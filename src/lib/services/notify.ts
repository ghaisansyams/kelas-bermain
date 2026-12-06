import "server-only";

import { db } from "@/lib/db";
import { siteConfig } from "@/data/site";
import { paymentAccounts } from "@/data/payment-accounts";
import { sendMail } from "@/lib/email/mailer";
import {
  paymentConfirmedMail,
  paymentRejectedMail,
  proofReceivedMail,
  registrationReceivedMail,
  type MailChild,
  type MailEvent,
  type MailLine,
} from "@/lib/email/templates";
import { getPackageMembers, ticketEligible } from "@/lib/services/package";
import {
  buildWhatsappTemplates,
  recommendedTemplate,
  type WhatsappTemplate,
  type WhatsappTemplateKey,
} from "@/lib/whatsapp/templates";
import { qrPng } from "@/lib/utils/qr";
import { formatDateRange } from "@/lib/utils/date";
import { formatRupiah } from "@/lib/utils/format";

/**
 * Email transaksional pendaftaran. Bukan server action: hanya dipanggil dari
 * kode server yang sudah memeriksa haknya (createRegistration, aksi admin, dan
 * pengiriman ulang yang diamankan access token).
 *
 * Semua dibangun ulang dari database, bukan dari data yang dikirim browser,
 * jadi isi email selalu sama dengan yang tercatat. Tidak ada fungsi di sini
 * yang melempar error: email gagal tidak boleh membatalkan apa pun.
 */

export type MailOutcome = "sent" | "no-email" | "failed";

interface Context {
  parentName: string;
  email: string | null;
  whatsapp: string;
  /** Status pembayaran saat ini (PENDING, WAITING_VERIFICATION, PAID, ...); kosong untuk kelas gratis. */
  paymentStatus: string | null;
  event: MailEvent;
  children: MailChild[];
  /** Anak yang berhak atas tiket QR (lunas atau kelas gratis). */
  ticketChildren: MailChild[];
  leadNumber: string;
  accessToken: string;
  needsPayment: boolean;
  total: number;
  invoiceNumber?: string;
  expiresAt?: Date | null;
  rejectionReason?: string | null;
}

const statusUrl = (token: string) => `${siteConfig.url.replace(/\/$/, "")}/payment/${token}`;

function formatDeadline(date: Date): string {
  const zone = { timeZone: "Asia/Jakarta" } as const;
  const day = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", ...zone }).format(date);
  const parts = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, ...zone }).formatToParts(date);
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  return `${day}, pukul ${pick("hour")}.${pick("minute")} WIB`;
}

async function loadContext(registrationId: string): Promise<Context | null> {
  const lead = await db.registrations.findUnique({
    where: { id: registrationId },
    select: {
      registration_number: true,
      access_token: true,
      customer_id: true,
      event_id: true,
      payment_method: true,
      amount: true,
      customers: { select: { full_name: true, email: true, whatsapp: true } },
      payments: {
        select: { amount: true, status: true, invoice_number: true, expires_at: true, rejection_reason: true },
        take: 1,
      },
    },
  });
  if (!lead) return null;

  const [event, members] = await Promise.all([
    db.events.findUnique({
      where: { id: lead.event_id },
      select: {
        title: true,
        start_date: true,
        end_date: true,
        time_start: true,
        timezone: true,
        location: true,
      },
    }),
    // Semua anak dalam paket pendaftaran yang sama (satu kiriman formulir).
    getPackageMembers(registrationId),
  ]);
  if (!event) return null;

  const place = event.location as { venue?: string; city?: string } | null;
  const payment = lead.payments[0];
  return {
    parentName: lead.customers.full_name,
    email: lead.customers.email?.trim() || null,
    whatsapp: lead.customers.whatsapp,
    paymentStatus: payment?.status ?? null,
    event: {
      title: event.title,
      date: formatDateRange(event.start_date.toISOString(), event.end_date.toISOString()),
      time: `${event.time_start} ${event.timezone}`,
      location: [place?.venue, place?.city].filter(Boolean).join(", ") || "Akan diinformasikan",
    },
    children: members.map((row) => ({
      name: row.childName,
      registrationNumber: row.registrationNumber,
    })),
    ticketChildren: members
      .filter(ticketEligible)
      .map((row) => ({ name: row.childName, registrationNumber: row.registrationNumber })),
    leadNumber: lead.registration_number,
    accessToken: lead.access_token,
    needsPayment: lead.payment_method !== "NONE",
    total: Number(payment?.amount ?? lead.amount),
    invoiceNumber: payment?.invoice_number ?? undefined,
    expiresAt: payment?.expires_at,
    rejectionReason: payment?.rejection_reason,
  };
}

async function deliver(
  ctx: Context,
  build: (to: string) => { subject: string; html: string; text: string },
  withTickets = false,
): Promise<MailOutcome> {
  if (!ctx.email) return "no-email";
  // QR dilampirkan sebagai gambar inline (cid) supaya tampil di Gmail tanpa
  // mengunduh apa pun dari server kita.
  const attachments = withTickets
    ? await Promise.all(
        ctx.ticketChildren.map(async (child, index) => ({
          filename: `tiket-${child.registrationNumber}.png`,
          content: await qrPng(child.registrationNumber),
          cid: `tiket-${index}`,
          contentType: "image/png",
        })),
      )
    : undefined;
  return (await sendMail({ to: ctx.email, ...build(ctx.email), attachments })) ? "sent" : "failed";
}

const toTickets = (ctx: Context) =>
  ctx.ticketChildren.map((child, index) => ({ ...child, cid: `tiket-${index}` }));

/** Email 1: pendaftaran diterima (+ tagihan untuk kelas berbayar). */
export async function sendRegistrationReceived(
  registrationId: string,
  priceLines?: MailLine[],
): Promise<MailOutcome> {
  try {
    const ctx = await loadContext(registrationId);
    if (!ctx) return "failed";
    return await deliver(ctx, () =>
      registrationReceivedMail({
        parentName: ctx.parentName,
        event: ctx.event,
        children: ctx.children,
        needsPayment: ctx.needsPayment,
        priceLines: priceLines ?? [],
        total: formatRupiah(ctx.total),
        accounts: paymentAccounts,
        deadline: ctx.expiresAt ? formatDeadline(ctx.expiresAt) : undefined,
        statusUrl: statusUrl(ctx.accessToken),
        // Kelas gratis langsung berhak atas tiket; kelas berbayar menunggu lunas.
        tickets: ctx.needsPayment ? [] : toTickets(ctx),
      }),
      !ctx.needsPayment,
    );
  } catch (error) {
    console.error("[email] registrasi", error);
    return "failed";
  }
}

async function contextForPayment(paymentId: string): Promise<Context | null> {
  const payment = await db.payments.findUnique({
    where: { id: paymentId },
    select: { registration_id: true },
  });
  return payment ? loadContext(payment.registration_id) : null;
}

/** Email 2: bukti transfer sudah terunggah dan menunggu diperiksa admin. */
export async function sendProofReceived(paymentId: string): Promise<MailOutcome> {
  try {
    const ctx = await contextForPayment(paymentId);
    if (!ctx) return "failed";
    return await deliver(ctx, () =>
      proofReceivedMail({
        parentName: ctx.parentName,
        event: ctx.event,
        registrationNumber: ctx.leadNumber,
        total: formatRupiah(ctx.total),
        statusUrl: statusUrl(ctx.accessToken),
      }),
    );
  } catch (error) {
    console.error("[email] bukti diterima", error);
    return "failed";
  }
}

/** Email 3: dikirim setelah admin memverifikasi pembayaran. */
export async function sendPaymentConfirmed(paymentId: string): Promise<MailOutcome> {
  try {
    const ctx = await contextForPayment(paymentId);
    if (!ctx) return "failed";
    return await deliver(ctx, () =>
      paymentConfirmedMail({
        parentName: ctx.parentName,
        event: ctx.event,
        children: ctx.children,
        total: formatRupiah(ctx.total),
        invoiceNumber: ctx.invoiceNumber,
        statusUrl: statusUrl(ctx.accessToken),
        tickets: toTickets(ctx),
      }),
      true,
    );
  } catch (error) {
    console.error("[email] lunas", error);
    return "failed";
  }
}

/** Email 4: bukti transfer ditolak, lengkap dengan alasannya. */
export async function sendPaymentRejected(paymentId: string, reason: string): Promise<MailOutcome> {
  try {
    const ctx = await contextForPayment(paymentId);
    if (!ctx) return "failed";
    return await deliver(ctx, () =>
      paymentRejectedMail({
        parentName: ctx.parentName,
        event: ctx.event,
        registrationNumber: ctx.leadNumber,
        reason,
        total: formatRupiah(ctx.total),
        statusUrl: statusUrl(ctx.accessToken),
      }),
    );
  } catch (error) {
    console.error("[email] ditolak", error);
    return "failed";
  }
}

/* ------------------------------------------------------------------ */
/* WhatsApp manual                                                     */
/* ------------------------------------------------------------------ */

export type WhatsappMessages =
  | {
      ok: true;
      parentName: string;
      whatsapp: string;
      /** Alamat email yang tersimpan, ditampilkan supaya admin bisa membandingkan dengan keluhan pendaftar. */
      email: string | null;
      leadNumber: string;
      templates: WhatsappTemplate[];
      recommended: WhatsappTemplateKey;
    }
  | { ok: false; error: string };

/**
 * Pendaftaran yang memegang tagihan untuk satu paket. Dipanggil dengan id
 * pendaftaran mana pun dari paket itu (daftar Registrasi menampilkan satu baris
 * per anak), supaya pesannya selalu memuat total dan semua anak.
 */
async function resolveLead(registrationId: string): Promise<string | null> {
  const row = await db.registrations.findUnique({
    where: { id: registrationId },
    select: { id: true, package_id: true },
  });
  if (!row) return null;
  if (!row.package_id) return row.id;
  const lead = await db.registrations.findFirst({
    where: { package_id: row.package_id, payments: { some: {} } },
    select: { id: true },
    orderBy: { registration_number: "asc" },
  });
  return lead?.id ?? row.id;
}

/**
 * Pesan WhatsApp manual untuk satu pendaftaran, isinya sama dengan email
 * otomatis. Hanya dibaca; tidak ada yang dikirim dari sini. Dibangun dari
 * database seperti email, jadi angkanya selalu sama dengan yang tercatat.
 */
export async function loadWhatsappMessages(registrationId: string): Promise<WhatsappMessages> {
  try {
    const leadId = await resolveLead(registrationId);
    const ctx = leadId ? await loadContext(leadId) : null;
    if (!ctx) return { ok: false, error: "Pendaftaran tidak ditemukan." };

    const templates = buildWhatsappTemplates(
      {
        parentName: ctx.parentName,
        event: ctx.event,
        children: ctx.children,
        leadNumber: ctx.leadNumber,
        total: formatRupiah(ctx.total),
        invoiceNumber: ctx.invoiceNumber,
        accounts: paymentAccounts,
        deadline: ctx.expiresAt ? formatDeadline(ctx.expiresAt) : undefined,
        statusUrl: statusUrl(ctx.accessToken),
        rejectionReason: ctx.rejectionReason,
        officeHours: siteConfig.officeHours,
        siteName: siteConfig.name,
      },
      ctx.needsPayment,
    );

    return {
      ok: true,
      parentName: ctx.parentName,
      whatsapp: ctx.whatsapp,
      email: ctx.email,
      leadNumber: ctx.leadNumber,
      templates,
      recommended: recommendedTemplate(ctx.paymentStatus, ctx.needsPayment),
    };
  } catch (error) {
    console.error("[whatsapp] pesan manual", error);
    return { ok: false, error: "Pesan gagal dimuat. Coba lagi." };
  }
}
