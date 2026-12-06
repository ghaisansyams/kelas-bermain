"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { after } from "next/server";
import { db } from "@/lib/db";
import { getEvents } from "@/lib/services/content";
import { getPricingConfig } from "@/lib/services/pricing-settings";
import { lookupVoucher } from "@/lib/services/voucher";
import type {
  Customer,
  PaymentMethod,
  Registration,
  RegistrationSource,
} from "@/lib/repositories/types";
import type { EventView } from "@/lib/types";
import { calculateRegistrationPrice, type PricingResult } from "@/lib/pricing";
import { upsertChild, upsertCustomer, type ChildInput, type CustomerInput } from "./customer";
import { formatDate } from "@/lib/utils/date";
import { createPayment, type PaymentInstruction } from "./payment";
import { birthDateError, freeChildFlags } from "@/lib/utils/age";
import { isEmail, MAX_EXTRA_COMPANIONS } from "@/lib/utils/validation";
import { emailHardProblem, isBlockingVerdict, verdictMessage } from "@/lib/utils/email-check";
import { verifyEmail } from "@/lib/services/email-verify";
import { pricingToLines } from "@/lib/utils/pricing-lines";
import { sendRegistrationReceived } from "@/lib/services/notify";
import { getPackageMembers, ticketEligible } from "@/lib/services/package";
import { qrDataUrl } from "@/lib/utils/qr";

/**
 * Layanan pendaftaran — satu-satunya tempat sebuah pendaftaran dibuat.
 *
 * Satu kiriman berisi satu atau lebih kelompok `participants`, masing-masing
 * pendamping pembayar dengan anak-anaknya sendiri. Pendaftaran PERSONAL
 * hanyalah satu kelompok; GROUP adalah beberapa.
 *
 * Ini server action, jadi isi permintaannya adalah masukan dari internet:
 * harga, ketersediaan, dan kuota dihitung ulang dari database di sini, dan
 * apa pun yang dikirim browser soal itu hanya dipakai untuk dibandingkan —
 * tidak pernah dipercaya. Dulu fungsi SQL menerima nominal dari klien apa
 * adanya; sekarang event dengan harga Rp0 yang dikarang di browser tidak
 * bisa menurunkan tagihan.
 */

export interface RegistrationParticipantGroup {
  companion: CustomerInput;
  /** Pendamping lain yang ikut datang; dikenai biaya kalau event menetapkannya. */
  extraCompanions: number;
  children: (ChildInput & { ageOverride?: boolean })[];
}

export interface RegistrationRequest {
  event: EventView;
  participants: RegistrationParticipantGroup[];
  source: RegistrationSource;
  /** Raw `?source=` value carried by the scanned QR. */
  qrSource?: string;
  /** What the parent picked under "Mengetahui Kelas Bermain dari". */
  heardFrom?: RegistrationSource;
  /** Affiliate code as typed, already uppercased. Never validated here. */
  affiliateCode?: string;
  notes?: string;
  /**
   * Computed once by `calculateRegistrationPrice` and shown to the parent on
   * the confirmation step — passed in rather than recomputed here so the
   * amount actually charged can never drift from what they agreed to.
   */
  pricing: PricingResult;
}

export interface RegistrationBatch {
  customerId: string;
  customerNumber: string;
  registrations: Registration[];
  /** Absent for free events. */
  payment?: PaymentInstruction;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  pricing: PricingResult;
}

export type RegistrationResult =
  | { ok: true; batch: RegistrationBatch }
  | { ok: false; error: string; field?: string };

function mapRegistration(row: {
  id: string;
  registration_number: string;
  access_token: string;
  customer_id: string;
  child_id: string;
  event_id: string;
  registration_date: Date;
  status: string;
  payment_status: string;
  attendance_status: string;
  certificate_status: string;
  payment_method: string;
  amount: unknown;
  source: string;
  qr_source: string | null;
  affiliate_code: string | null;
  notes: string | null;
}): Registration {
  return {
    id: row.id,
    registrationNumber: row.registration_number,
    accessToken: row.access_token,
    customerId: row.customer_id,
    childId: row.child_id,
    eventId: row.event_id,
    registrationDate: row.registration_date.toISOString(),
    status: row.status as Registration["status"],
    paymentStatus: row.payment_status as Registration["paymentStatus"],
    attendanceStatus: row.attendance_status as Registration["attendanceStatus"],
    certificateStatus: row.certificate_status as Registration["certificateStatus"],
    paymentMethod: row.payment_method as PaymentMethod,
    amount: Number(row.amount),
    source: row.source as RegistrationSource,
    qrSource: row.qr_source ?? undefined,
    affiliateCode: row.affiliate_code ?? undefined,
    notes: row.notes ?? undefined,
  };
}

/** Penolakan yang disengaja di dalam transaksi; membatalkan semuanya. */
class RegistrationRefused extends Error {
  constructor(
    message: string,
    readonly field?: string,
  ) {
    super(message);
  }
}

export async function createRegistration(
  request: RegistrationRequest,
): Promise<RegistrationResult> {
  const { participants, source } = request;

  const totalChildren = participants.reduce((sum, group) => sum + group.children.length, 0);
  if (totalChildren === 0) {
    return { ok: false, error: "Tambahkan minimal satu data anak." };
  }

  // Email pendamping pertama dipakai untuk semua konfirmasi, jadi diperiksa
  // di server juga — bukan hanya di formulir.
  const leadEmail = participants[0]?.companion.email ?? "";
  if (!isEmail(leadEmail)) {
    return { ok: false, error: "Isi alamat email yang valid untuk menerima konfirmasi.", field: "email" };
  }
  const hardProblem = emailHardProblem(leadEmail);
  if (hardProblem) return { ok: false, error: hardProblem, field: "email" };
  // Alamat yang pasti tidak bisa menerima email (akun Gmail tidak ada, domain tanpa
  // server email) ditolak di sini; tagihannya tidak akan pernah sampai. Hasil yang
  // "tidak bisa dipastikan" tidak menghalangi pendaftaran.
  const verdict = await verifyEmail(leadEmail);
  if (isBlockingVerdict(verdict)) {
    return { ok: false, error: verdictMessage(verdict) ?? "Alamat email ini tidak bisa menerima email.", field: "email" };
  }

  for (const group of participants) {
    for (const child of group.children) {
      const problem = birthDateError(String(child.dateOfBirth ?? ""));
      if (problem) return { ok: false, error: `${child.fullName || "Anak"}: ${problem}`, field: "children" };
    }
  }

  // Event dimuat ulang dari database. Yang dikirim browser hanya dipakai
  // sebagai penunjuk id — harga dan ketersediaannya tidak dipercaya.
  const events = await getEvents();
  const event = events.find((item) => item.id === request.event.id);
  if (!event) return { ok: false, error: "Kelas ini tidak ditemukan." };

  if (event.availability !== "open") {
    return {
      ok: false,
      error:
        event.availability === "full"
          ? "Kuota kelas ini sudah penuh."
          : "Pendaftaran kelas ini sudah ditutup.",
    };
  }
  if (totalChildren > event.seatsLeft) {
    return {
      ok: false,
      error: `Sisa kuota tinggal ${event.seatsLeft} anak, sedangkan kamu mendaftarkan ${totalChildren}.`,
    };
  }

  const isFree = event.registration.type === "FREE";
  const method: PaymentMethod = isFree ? "NONE" : event.registration.method;
  const unitPrice = isFree ? 0 : (event.registration.price ?? 0);
  const extraCompanionPrice = isFree ? 0 : (event.registration.extraCompanionPrice ?? 0);

  // Siapa yang gratis dan berapa pendamping tambahan dihitung ulang di sini
  // dari tanggal lahir dan jumlah yang dikirim; angka dari browser hanya
  // dibandingkan dengan hasilnya di bawah.
  const freeFlags = freeChildFlags(
    participants.map((group) => group.children.map((child) => child.dateOfBirth)),
    event.startDate,
  );
  const freeChildrenCount = freeFlags.flat().filter(Boolean).length;
  const extraByGroup = participants.map((group) =>
    Math.min(MAX_EXTRA_COMPANIONS, Math.max(0, Math.floor(Number(group.extraCompanions) || 0))),
  );
  const extraCompanions = extraByGroup.reduce((sum, count) => sum + count, 0);

  // Harga dihitung ulang dengan aturan dan voucher dari database. Kalau hasilnya
  // beda dari yang disetujui orang tua di layar konfirmasi, pendaftaran
  // ditolak — lebih baik meminta mereka melihat angka baru daripada menagih
  // nominal yang tidak pernah mereka lihat.
  const affiliateCode = request.affiliateCode?.trim() || undefined;
  const affiliate = affiliateCode
    ? await db.affiliates.findFirst({
        where: { code: { equals: affiliateCode, mode: "insensitive" }, status: "ACTIVE" },
        select: { id: true },
      })
    : null;

  const voucherCode = request.pricing.voucher?.code;
  const voucher = voucherCode
    ? await lookupVoucher(voucherCode, totalChildren, event.id)
    : null;

  const pricing = calculateRegistrationPrice({
    eventPrice: unitPrice,
    childrenCount: totalChildren,
    freeChildrenCount,
    extraCompanions,
    extraCompanionPrice,
    hasActiveAffiliate: Boolean(affiliate),
    affiliateCode,
    voucher: voucher?.ok ? voucher.voucher : null,
    config: await getPricingConfig(),
  });

  if (!isFree && pricing.total !== request.pricing.total) {
    return {
      ok: false,
      error:
        "Total pembayaran berubah sejak kamu membukanya. Muat ulang halaman ini untuk melihat angka terbaru.",
    };
  }

  try {
    const outcome = await db.$transaction(async (tx) => {
      // Baris event dikunci selama transaksi. Tanpa kunci, dua keluarga yang
      // mendaftar untuk kursi terakhir pada detik yang sama sama-sama lolos
      // pemeriksaan kuota dan kelas kelebihan peserta.
      const locked = await tx.$queryRaw<{ capacity: number }[]>`
        select capacity from events where id = ${event.id} for update`;
      if (!locked[0]) throw new RegistrationRefused("Kelas ini tidak ditemukan.");

      const taken = await tx.registrations.count({
        where: { event_id: event.id, status: { not: "CANCELLED" } },
      });
      if (taken + totalChildren > locked[0].capacity) {
        throw new RegistrationRefused(
          `Kuota baru saja terisi. Sisa ${Math.max(0, locked[0].capacity - taken)} kursi.`,
        );
      }

      // Penanda paket: semua anak dari kiriman ini ditutup satu pembayaran.
      const packageId = randomUUID();
      const created: Registration[] = [];
      // Pendamping pertama yang mengisi formulir adalah yang mengoordinasi
      // pembayaran: tagihan satu paket dibebankan ke pendaftarannya.
      let leadCustomer: Customer | null = null;

      for (const [groupIndex, group] of participants.entries()) {
        const { customer } = await upsertCustomer(tx, { ...group.companion, source });
        if (!leadCustomer) leadCustomer = customer;

        for (const [childIndex, child] of group.children.entries()) {
          const childRow = await upsertChild(tx, customer.id, child);

          const duplicate = await tx.registrations.findFirst({
            where: {
              customer_id: customer.id,
              child_id: childRow.id,
              event_id: event.id,
              status: { not: "CANCELLED" },
            },
            select: { id: true },
          });
          if (duplicate) {
            throw new RegistrationRefused(
              `${childRow.fullName} (tanggal lahir ${formatDate(child.dateOfBirth)}) sudah terdaftar di kelas ini dengan nomor WhatsApp yang sama. Kalau ini anak yang berbeda, periksa lagi tanggal lahirnya. Untuk melihat pendaftarannya, buka halaman Cek Tiket.`,
              "children",
            );
          }

          const row = await tx.registrations.create({
            data: {
              customer_id: customer.id,
              child_id: childRow.id,
              event_id: event.id,
              // Anak gratis tercatat Rp0, jadi daftar registrasi menunjukkan
              // siapa yang tidak membayar tanpa perlu menghitung ulang.
              amount: freeFlags[groupIndex][childIndex] ? 0 : unitPrice,
              extra_companions: childIndex === 0 ? extraByGroup[groupIndex] : 0,
              status: isFree ? "CONFIRMED" : "REGISTERED",
              payment_status: isFree ? "NOT_REQUIRED" : "PENDING",
              payment_method: method,
              source,
              qr_source: request.qrSource || null,
              affiliate_code: affiliateCode || null,
              age_override: Boolean(child.ageOverride),
              package_id: packageId,
            },
          });
          created.push(mapRegistration(row));
        }
      }

      const totalAmount = isFree ? 0 : pricing.total;
      let payment: PaymentInstruction | undefined;

      if (!isFree && leadCustomer) {
        const lead = created[0];
        const result = await createPayment(
          tx,
          {
            registrationId: lead.id,
            registrationNumber: lead.registrationNumber,
            customerId: leadCustomer.id,
            eventId: event.id,
            eventTitle: event.title,
            amount: totalAmount,
          },
          method,
        );
        payment = result?.instruction;
      }

      return {
        ok: true as const,
        batch: {
          customerId: leadCustomer?.id ?? "",
          customerNumber: leadCustomer?.customerNumber ?? "",
          registrations: created,
          payment,
          totalAmount,
          paymentMethod: method,
          pricing,
        },
      };
    });

    // Email konfirmasi dikirim setelah transaksi selesai dan tidak ditunggu:
    // pendaftaran sudah tersimpan, jadi server email yang lambat atau menolak tidak
    // boleh membuat orang tua melihat "gagal".
    const leadRegistration = outcome.batch.registrations[0];
    if (leadRegistration) {
      const priceLines = isFree ? [] : pricingToLines(outcome.batch.pricing);
      after(() => sendRegistrationReceived(leadRegistration.id, priceLines));
    }
    return outcome;
  } catch (error) {
    if (error instanceof RegistrationRefused) {
      return { ok: false, error: error.message, field: error.field };
    }
    return { ok: false, error: "Gagal menyimpan pendaftaran. Coba lagi sebentar lagi." };
  }
}

export interface TicketView {
  childName: string;
  registrationNumber: string;
  /** QR sebagai data URL PNG; isinya nomor pendaftaran. */
  qr: string;
  /** ISO; terisi kalau anak ini sudah dipindai di lokasi. */
  checkedInAt: string | null;
}

export interface RegistrationStatusView {
  registrationNumber: string;
  eventId: string;
  /** Dibaca dari database; "—" di layar kalau event-nya sudah dihapus. */
  eventTitle: string;
  eventDate: string;
  eventSlug: string;
  eventVenue: string;
  status: string;
  paymentStatus: string;
  paymentMethod: PaymentMethod;
  amount: number;
  childFullName: string;
  customerFullName: string;
  customerWhatsapp: string;
  paymentId: string | null;
  paymentExpiresAt: string | null;
  /** Issued when an admin confirms the payment; null until then. */
  invoiceNumber: string | null;
  paidAt: string | null;
  /** Alasan admin menolak bukti transfer; null kalau tidak sedang ditolak. */
  rejectionReason: string | null;
  /** Satu tiket QR per anak di paket ini; kosong sampai lunas (atau kelas gratis). */
  tickets: TicketView[];
  /** Bukti transfer yang terakhir dikirim; null kalau belum ada berkas. */
  proof: { url: string; isPdf: boolean; sentAt: string | null } | null;
}

/** Dicari lewat access_token acak dari URL — tidak pernah lewat nomor berurutan. */
export async function getRegistrationByToken(
  token: string,
): Promise<RegistrationStatusView | null> {
  // Token bukan uuid sah akan membuat Postgres melempar error; itu "tidak
  // ditemukan", bukan kegagalan server.
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token)) {
    await logStatusMiss("format-token-salah", token);
    return null;
  }

  try {
    const row = await db.registrations.findFirst({
      where: { access_token: token },
      select: {
        id: true,
        registration_number: true,
        event_id: true,
        status: true,
        payment_status: true,
        payment_method: true,
        amount: true,
        children: { select: { full_name: true } },
        customers: { select: { full_name: true, whatsapp: true } },
        payments: {
          select: {
            id: true,
            amount: true,
            expires_at: true,
            invoice_number: true,
            paid_at: true,
            rejection_reason: true,
            proof_url: true,
            proof_submitted_at: true,
          },
          take: 1,
        },
      },
    });
    if (!row) {
      await logStatusMiss("tidak-ada-di-database", token);
      return null;
    }

    const payment = row.payments[0] ?? null;
    const members = await getPackageMembers(row.id);
    const tickets: TicketView[] = await Promise.all(
      members.filter(ticketEligible).map(async (member) => ({
        childName: member.childName,
        registrationNumber: member.registrationNumber,
        qr: await qrDataUrl(member.registrationNumber),
        checkedInAt: member.checkedInAt ? member.checkedInAt.toISOString() : null,
      })),
    );
    const event = await db.events.findUnique({
      where: { id: row.event_id },
      select: { title: true, start_date: true, slug: true, location: true },
    });
    return {
      registrationNumber: row.registration_number,
      eventId: row.event_id,
      eventTitle: event?.title ?? "",
      eventDate: event ? event.start_date.toISOString().slice(0, 10) : "",
      eventSlug: event?.slug ?? "",
      eventVenue: String((event?.location as { venue?: string } | null)?.venue ?? ""),
      status: row.status,
      paymentStatus: row.payment_status,
      paymentMethod: row.payment_method as PaymentMethod,
      // Tagihan sebenarnya, bukan harga satuan. Untuk keluarga dengan tiga
      // anak, kolom amount di pendaftaran hanyalah harga satu anak — dan
      // halaman ini menyuruh orang tua mentransfer angka yang tertulis di sini.
      amount: Number(payment?.amount ?? row.amount),
      childFullName: row.children.full_name,
      customerFullName: row.customers.full_name,
      customerWhatsapp: row.customers.whatsapp,
      paymentId: payment?.id ?? null,
      paymentExpiresAt: payment?.expires_at ? payment.expires_at.toISOString() : null,
      invoiceNumber: payment?.invoice_number ?? null,
      paidAt: payment?.paid_at ? payment.paid_at.toISOString() : null,
      rejectionReason: payment?.rejection_reason ?? null,
      tickets,
      proof: payment?.proof_url
        ? {
            // Versi di URL: bukti pengganti tidak boleh tertahan di cache browser.
            url: `/api/proof/${token}?v=${payment.proof_submitted_at?.getTime() ?? 0}`,
            isPdf: payment.proof_url.toLowerCase().endsWith(".pdf"),
            sentAt: payment.proof_submitted_at ? payment.proof_submitted_at.toISOString() : null,
          }
        : null,
    };
  } catch (error) {
    await logStatusMiss("galat-server", token, error);
    return null;
  }
}

/**
 * Catatan diagnosis: halaman status yang menjawab "tidak ditemukan" hanya
 * tercatat di log server dengan alasannya, host yang dipakai pengunjung, dan
 * jenis perangkatnya. Tanpa ini tiga penyebab berbeda (tautan terpotong, server
 * lain, galat internal) tampak sama di layar. Token dipotong; tidak ada data diri.
 */
async function logStatusMiss(reason: string, token: string, error?: unknown) {
  try {
    const h = await headers();
    console.warn(
      `[status] ${reason} token=${String(token).slice(0, 12)}… len=${String(token).length} host=${h.get("host")} origin=${h.get("origin")} ua=${(h.get("user-agent") ?? "").slice(0, 90)}`,
      error ?? "",
    );
  } catch {
    // Diagnosis tidak boleh mengganggu jawaban.
  }
}
