"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils/cn";

/** Jeda antar pengecekan angka baru ke server. */
const POLL_MS = 20_000;
const REGISTRATIONS_PATH = "/admin/registrations";

export type BadgeKey = "registrations";

interface BadgesValue {
  counts: Record<BadgeKey, number>;
  /** Admin membuka Registrasi: angka hilang dan tercatat di server. */
  markSeen: (key: BadgeKey) => void;
}

const BadgesContext = createContext<BadgesValue>({
  counts: { registrations: 0 },
  markSeen: () => {},
});

/**
 * Angka pemberitahuan di sidebar (kini: pendaftaran baru di Registrasi).
 *
 * Awalnya dari server, lalu dicek ulang tiap beberapa detik selagi tab
 * terlihat, jadi pendaftaran yang masuk muncul tanpa memuat ulang halaman.
 * Angka hilang begitu admin membuka atau mengklik Registrasi.
 */
export function AdminBadgesProvider({
  initial,
  children,
}: {
  initial: Record<BadgeKey, number>;
  children: ReactNode;
}) {
  const pathname = usePathname();
  // Memuat langsung di halaman Registrasi: jangan sempat memperlihatkan angka lalu menghapusnya.
  const [registrations, setRegistrations] = useState(
    pathname.startsWith(REGISTRATIONS_PATH) ? 0 : initial.registrations,
  );

  const markSeen = useCallback((key: BadgeKey) => {
    if (key !== "registrations") return;
    setRegistrations(0);
    fetch("/api/admin/badges", { method: "POST" }).catch(() => {});
  }, []);

  useEffect(() => {
    if (pathname.startsWith(REGISTRATIONS_PATH)) markSeen("registrations");
  }, [pathname, markSeen]);

  useEffect(() => {
    let active = true;
    async function check() {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch("/api/admin/badges", { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as { registrations?: number };
        if (active && typeof data.registrations === "number") setRegistrations(data.registrations);
      } catch {
        // jaringan putus sebentar: dicoba lagi pada putaran berikutnya
      }
    }
    const timer = setInterval(check, POLL_MS);
    const onVisible = () => void check();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const value = useMemo<BadgesValue>(() => ({ counts: { registrations }, markSeen }), [registrations, markSeen]);
  return <BadgesContext.Provider value={value}>{children}</BadgesContext.Provider>;
}

export function useAdminBadges(): BadgesValue {
  return useContext(BadgesContext);
}

/** Lencana angka di samping nama menu. Kosong kalau tidak ada yang baru. */
export function NavBadge({ count, className }: { count: number; className?: string }) {
  if (count <= 0) return null;
  return (
    <span
      className={cn(
        "ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-pill bg-brand px-1.5 text-xs font-bold leading-none text-white",
        className,
      )}
    >
      {count > 99 ? "99+" : count}
      <span className="sr-only"> pendaftaran baru</span>
    </span>
  );
}

/**
 * Tautan menu yang bisa membawa lencana. Isinya (ikon dan nama) dikirim dari
 * server sebagai `children`, karena komponen ikon tidak bisa dilewatkan ke
 * komponen browser sebagai properti.
 */
export function AdminNavLink({
  href,
  className,
  badge,
  children,
}: {
  href: string;
  className?: string;
  badge?: BadgeKey;
  children: ReactNode;
}) {
  const { counts, markSeen } = useAdminBadges();
  const pathname = usePathname();
  const router = useRouter();

  return (
    <Link
      href={href}
      className={className}
      onClick={() => {
        if (!badge) return;
        markSeen(badge);
        // Sudah di halaman yang sama: muat ulang daftarnya supaya yang baru langsung terlihat.
        if (pathname === href) router.refresh();
      }}
    >
      {children}
      {badge ? <NavBadge count={counts[badge]} /> : null}
    </Link>
  );
}
