/**
 * Pemeriksaan alamat email yang murni (tanpa jaringan), dipakai browser dan server:
 * koreksi salah ketik domain ("gmial.com") dan aturan nama Gmail.
 *
 * Koreksi tidak pernah dipasang otomatis. Pengunjung ditanya "Maksud Anda ...?"
 * dan dialah yang memutuskan, karena alamat yang tampak keliru kadang memang benar.
 */

/** Hasil pemeriksaan ke server, ditampilkan di bawah kolom email. */
export type EmailVerdict =
  /** Gmail: akunnya ada dan bisa menerima email. */
  | { status: "exists" }
  /** Domain bisa menerima email, tetapi kotak masuknya tidak bisa dipastikan. */
  | { status: "ok" }
  /** Gmail: akun tidak ditemukan. Email ke sini pasti tidak sampai. */
  | { status: "missing" }
  /** Gmail: akun ada tetapi sudah dinonaktifkan. */
  | { status: "disabled" }
  /** Domain tidak punya server email. */
  | { status: "no-domain"; domain: string }
  /** Tidak bisa dipastikan (jaringan, batas waktu). Tidak boleh dianggap salah. */
  | { status: "unknown" };

/** Status yang membuat email pasti tidak bisa menerima pesan. */
export function isBlockingVerdict(verdict: EmailVerdict): boolean {
  return verdict.status === "missing" || verdict.status === "disabled" || verdict.status === "no-domain";
}

export function verdictMessage(verdict: EmailVerdict): string | null {
  switch (verdict.status) {
    case "missing":
      return "Alamat Gmail ini tidak ditemukan, jadi email tidak akan sampai. Cek lagi penulisannya.";
    case "disabled":
      return "Akun Gmail ini sudah dinonaktifkan dan tidak bisa menerima email. Pakai alamat lain.";
    case "no-domain":
      return `Alamat dengan @${verdict.domain} tidak bisa menerima email. Cek penulisan setelah tanda @.`;
    default:
      return null;
  }
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function splitEmail(value: string): { local: string; domain: string } | null {
  const email = value.trim();
  const at = email.lastIndexOf("@");
  if (at <= 0 || at === email.length - 1) return null;
  return { local: email.slice(0, at), domain: email.slice(at + 1).toLowerCase() };
}

/* ------------------------------------------------------------------ */
/* Koreksi salah ketik                                                 */
/* ------------------------------------------------------------------ */

/** Penyedia email yang paling sering dipakai pendaftar. */
const COMMON_DOMAINS = [
  "gmail.com",
  "yahoo.com",
  "yahoo.co.id",
  "ymail.com",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "icloud.com",
  "proton.me",
  "protonmail.com",
];

/**
 * Domain asli yang kebetulan mirip dengan daftar di atas (mail.com dekat
 * dengan gmail.com). Tidak boleh dianggap salah ketik.
 */
const REAL_LOOKALIKES = new Set([
  "mail.com",
  "email.com",
  "gmx.com",
  "gmx.net",
  "aol.com",
  "me.com",
  "msn.com",
  "zoho.com",
  "yandex.com",
  "pm.me",
  "hey.com",
  "fastmail.com",
  "googlemail.com",
  "yahoo.co.uk",
  "yahoo.co.jp",
  "yahoo.com.sg",
  "yahoo.com.au",
  "hotmail.co.uk",
  "outlook.co.id",
  "outlook.co.uk",
]);

/** Jarak penyuntingan (sisip, hapus, ganti, tukar dua huruf bersebelahan). */
export function editDistance(a: string, b: string): number {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const d: number[][] = Array.from({ length: rows }, (_, i) => {
    const row = new Array<number>(cols).fill(0);
    row[0] = i;
    return row;
  });
  for (let j = 0; j < cols; j++) d[0][j] = j;
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[rows - 1][cols - 1];
}

/**
 * Domain yang kemungkinan dimaksud, atau null kalau domainnya sudah benar,
 * dikenal, atau tidak mirip dengan penyedia mana pun.
 */
function closestDomain(rawDomain: string): string | null {
  // Salah ketik tanda baca: "gmail,com", "gmail..com", "gmail com".
  const domain = rawDomain.replace(/[\s,;]+/g, ".").replace(/\.{2,}/g, ".").replace(/^\.|\.$/g, "");

  if (COMMON_DOMAINS.includes(domain)) return domain === rawDomain ? null : domain;
  if (REAL_LOOKALIKES.has(domain)) return null;

  // Tanpa akhiran: "@gmail" atau "@yahoo" cukup dilengkapi.
  if (!domain.includes(".")) {
    const hit = COMMON_DOMAINS.find((known) => known.split(".")[0] === domain);
    if (hit) return hit;
  }

  let best: { domain: string; distance: number } | null = null;
  for (const known of COMMON_DOMAINS) {
    // Domain pendek hanya boleh beda satu huruf; yang panjang (yahoo.co.id) dua.
    const limit = known.length >= 10 ? 2 : 1;
    const distance = editDistance(domain, known);
    if (distance <= limit && (!best || distance < best.distance)) best = { domain: known, distance };
  }
  return best?.domain ?? null;
}

/** Alamat yang disarankan, atau null kalau tidak ada yang perlu dikoreksi. */
export function suggestEmail(value: string): string | null {
  const parts = splitEmail(value);
  if (!parts) return null;
  const fixed = closestDomain(parts.domain);
  if (!fixed || fixed === parts.domain) return null;
  return `${parts.local}@${fixed}`;
}

/* ------------------------------------------------------------------ */
/* Aturan nama Gmail                                                   */
/* ------------------------------------------------------------------ */

const GMAIL_DOMAINS = new Set(["gmail.com", "googlemail.com"]);

export function isGmailDomain(domain: string): boolean {
  return GMAIL_DOMAINS.has(domain.toLowerCase());
}

/**
 * Nama Gmail punya aturan ketat: huruf, angka, dan titik; 6 sampai 30 karakter;
 * titik tidak di awal, di akhir, atau berurutan. Yang melanggar tidak mungkin
 * ada. Bagian setelah "+" (alias) tidak dihitung.
 *
 * `error` = pasti tidak ada. `warn` = sangat jarang ada (akun lama yang lebih
 * pendek dari 6), jadi hanya diperingatkan, tidak diblokir.
 */
export function gmailProblem(value: string): { level: "error" | "warn"; message: string } | null {
  const parts = splitEmail(value);
  if (!parts || !isGmailDomain(parts.domain)) return null;

  const name = parts.local.split("+")[0].toLowerCase();
  if (/[^a-z0-9.]/.test(name)) {
    return { level: "error", message: "Nama Gmail hanya boleh berisi huruf, angka, dan titik (tanpa spasi, garis bawah, atau tanda lain)." };
  }
  if (name.startsWith(".") || name.endsWith(".") || name.includes("..")) {
    return { level: "error", message: "Nama Gmail tidak boleh diawali atau diakhiri titik, dan tidak boleh ada dua titik berurutan." };
  }
  if (name.length > 30) {
    return { level: "error", message: "Nama Gmail maksimal 30 karakter, jadi alamat ini tidak mungkin ada." };
  }
  if (name.length < 6) {
    return { level: "warn", message: "Nama Gmail biasanya minimal 6 karakter. Cek lagi, mungkin ada huruf yang kurang." };
  }
  return null;
}

/**
 * Masalah yang membuat alamat pasti ditolak (format salah atau nama Gmail yang
 * mustahil). Dipakai di formulir dan di server dengan teks yang sama.
 */
export function emailHardProblem(value: string): string | null {
  const email = value.trim();
  if (!EMAIL.test(email) || email.length > 255) {
    return "Isi alamat email yang benar, contoh: nama@gmail.com.";
  }
  const gmail = gmailProblem(email);
  return gmail?.level === "error" ? gmail.message : null;
}
