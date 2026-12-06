import "server-only";

import net from "node:net";
import dns from "node:dns/promises";
import { emailHardProblem, isGmailDomain, splitEmail, type EmailVerdict } from "@/lib/utils/email-check";

/**
 * Memeriksa apakah sebuah alamat email bisa menerima pesan, tanpa mengirim apa pun.
 *
 * 1. Domain: harus punya server email (MX). "gmial.com" atau domain karangan
 *    tidak punya, jadi email ke sana pasti hilang.
 * 2. Khusus Gmail: ditanyakan langsung ke server Google ("apakah penerima ini
 *    ada?") lewat langkah RCPT TO pada SMTP, lalu sambungan ditutup sebelum
 *    ada isi surat. Google menjawab tegas: 550 5.1.1 = akun tidak ada.
 *
 * Penyedia lain (Yahoo, Outlook, domain kantor) sengaja tidak ditanya satu per
 * satu: mereka menerima semua alamat lalu membuang yang tidak ada, jadi
 * jawabannya tidak bisa dipercaya. Untuk itu hasilnya hanya "domain valid".
 *
 * Hasil "unknown" (jaringan putus, port 25 diblokir hosting, batas waktu)
 * tidak pernah dianggap salah: pendaftar tidak boleh tertolak gara-gara
 * pengecekan kami yang gagal.
 */

const CACHE_MS = 30 * 60_000;
const DNS_TIMEOUT_MS = 3_000;
const PROBE_TIMEOUT_MS = 6_000;

type DomainState = "mail" | "none" | "unknown";

const domainCache = new Map<string, { state: DomainState; at: number }>();
const mailboxCache = new Map<string, { verdict: EmailVerdict; at: number }>();

function fresh<T extends { at: number }>(entry: T | undefined): entry is T {
  return Boolean(entry && Date.now() - entry.at < CACHE_MS);
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Object.assign(new Error("timeout"), { code: "ETIMEOUT" })), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

async function mailExchangers(domain: string): Promise<{ state: DomainState; hosts: string[] }> {
  try {
    const records = await withTimeout(dns.resolveMx(domain), DNS_TIMEOUT_MS);
    // "Null MX" (RFC 7505): domain menyatakan sendiri tidak menerima email.
    const usable = records.filter((r) => r.exchange !== "" && r.exchange !== ".");
    if (usable.length > 0) {
      return { state: "mail", hosts: usable.sort((a, b) => a.priority - b.priority).map((r) => r.exchange) };
    }
    if (records.length > 0) return { state: "none", hosts: [] };
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code !== "ENODATA" && code !== "ENOTFOUND") return { state: "unknown", hosts: [] };
  }

  // Tanpa MX, aturan SMTP memakai alamat domain itu sendiri (A/AAAA).
  for (const lookup of [dns.resolve4, dns.resolve6]) {
    try {
      const addresses = await withTimeout(lookup(domain), DNS_TIMEOUT_MS);
      if (addresses.length > 0) return { state: "mail", hosts: [domain] };
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code !== "ENODATA" && code !== "ENOTFOUND") return { state: "unknown", hosts: [] };
    }
  }
  return { state: "none", hosts: [] };
}

/* ------------------------------------------------------------------ */
/* Tanya Gmail                                                         */
/* ------------------------------------------------------------------ */

type Probe = { kind: "exists" | "missing" | "disabled" | "unknown"; network: boolean };

/** Menyambung ke port 25 sebentar: sapa, sebut pengirim, tanya penerima, lalu pamit. */
function askRecipient(host: string, recipient: string, from: string, helo: string): Promise<Probe> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port: 25 });
    let buffer = "";
    let step = 0;
    let finished = false;

    const finish = (probe: Probe) => {
      if (finished) return;
      finished = true;
      socket.destroy();
      resolve(probe);
    };

    socket.setTimeout(PROBE_TIMEOUT_MS, () => finish({ kind: "unknown", network: true }));
    socket.on("error", () => finish({ kind: "unknown", network: true }));
    socket.on("close", () => finish({ kind: "unknown", network: step === 0 }));

    socket.on("data", (chunk) => {
      buffer += chunk.toString("utf8");
      for (;;) {
        const match = buffer.match(/^(\d{3})([ -])([^\r\n]*)\r?\n/);
        if (!match) break;
        buffer = buffer.slice(match[0].length);
        if (match[2] === "-") continue; // baris lanjutan; tunggu baris terakhir

        const code = Number(match[1]);
        const text = match[3];
        if (step === 0) {
          if (code !== 220) return finish({ kind: "unknown", network: false });
          socket.write(`EHLO ${helo}\r\n`);
        } else if (step === 1) {
          if (code !== 250) return finish({ kind: "unknown", network: false });
          socket.write(`MAIL FROM:<${from}>\r\n`);
        } else if (step === 2) {
          if (code !== 250) return finish({ kind: "unknown", network: false });
          socket.write(`RCPT TO:<${recipient}>\r\n`);
        } else {
          socket.write("QUIT\r\n");
          if (code === 250 || code === 251) return finish({ kind: "exists", network: false });
          // 552 5.2.2 = kotak masuk penuh: akunnya ada.
          if (code === 552 || /5\.2\.2|OverQuota/i.test(text)) return finish({ kind: "exists", network: false });
          if (/5\.2\.1|DisabledUser/i.test(text)) return finish({ kind: "disabled", network: false });
          if (code === 550 && /5\.1\.1|NoSuchUser/i.test(text)) return finish({ kind: "missing", network: false });
          return finish({ kind: "unknown", network: false });
        }
        step++;
      }
    });
  });
}

// Banyak hosting memblokir port 25 keluar. Setelah beberapa kali gagal tersambung,
// berhenti mencoba sebentar supaya setiap pendaftar tidak menunggu batas waktu.
let networkFailures = 0;
let pausedUntil = 0;
const recentProbes: number[] = [];
const MAX_PROBES_PER_MINUTE = 40;

function probeAllowed(): boolean {
  const now = Date.now();
  if (now < pausedUntil) return false;
  while (recentProbes.length > 0 && now - recentProbes[0] > 60_000) recentProbes.shift();
  if (recentProbes.length >= MAX_PROBES_PER_MINUTE) return false;
  recentProbes.push(now);
  return true;
}

function senderIdentity(): { from: string; helo: string } {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  let helo = "kelasbermain.id";
  try {
    const host = new URL(site).hostname;
    if (host && host.includes(".") && !/^\d+\.\d+\.\d+\.\d+$/.test(host)) helo = host;
  } catch {
    // alamat situs belum diisi: pakai bawaan
  }
  const configured = (process.env.MAIL_FROM ?? "").match(/<([^>]+)>/)?.[1] ?? process.env.MAIL_FROM ?? "";
  const from = /^[^\s@]+@[^\s@]+$/.test(configured) ? configured : `noreply@${helo}`;
  return { from, helo };
}

async function askGmail(email: string, hosts: string[]): Promise<EmailVerdict> {
  const cached = mailboxCache.get(email);
  if (fresh(cached)) return cached.verdict;
  if (!probeAllowed() || hosts.length === 0) return { status: "ok" };

  const { from, helo } = senderIdentity();
  const probe = await askRecipient(hosts[0], email, from, helo);

  if (probe.network) {
    networkFailures += 1;
    if (networkFailures >= 3) {
      pausedUntil = Date.now() + 10 * 60_000;
      networkFailures = 0;
    }
  } else {
    networkFailures = 0;
  }

  const verdict: EmailVerdict =
    probe.kind === "exists"
      ? { status: "exists" }
      : probe.kind === "missing"
        ? { status: "missing" }
        : probe.kind === "disabled"
          ? { status: "disabled" }
          : { status: "ok" };

  // Jawaban sementara (jaringan, batas waktu) tidak disimpan supaya dicoba lagi.
  if (probe.kind !== "unknown") mailboxCache.set(email, { verdict, at: Date.now() });
  return verdict;
}

/* ------------------------------------------------------------------ */
/* Pintu masuk                                                         */
/* ------------------------------------------------------------------ */

export async function verifyEmail(raw: string): Promise<EmailVerdict> {
  const email = String(raw ?? "").trim().toLowerCase();
  // Format dan nama Gmail yang mustahil sudah ditolak lebih awal oleh pemanggil.
  if (emailHardProblem(email)) return { status: "unknown" };

  const parts = splitEmail(email);
  if (!parts) return { status: "unknown" };

  let domain = domainCache.get(parts.domain);
  let hosts: string[] = [];
  if (!fresh(domain)) {
    const result = await mailExchangers(parts.domain);
    domain = { state: result.state, at: Date.now() };
    hosts = result.hosts;
    // Hasil "unknown" (DNS sedang bermasalah) tidak disimpan.
    if (result.state !== "unknown") domainCache.set(parts.domain, domain);
  }

  if (domain.state === "none") return { status: "no-domain", domain: parts.domain };
  if (domain.state === "unknown") return { status: "unknown" };

  if (isGmailDomain(parts.domain)) {
    if (hosts.length === 0) hosts = (await mailExchangers(parts.domain)).hosts;
    return askGmail(email, hosts);
  }
  return { status: "ok" };
}
