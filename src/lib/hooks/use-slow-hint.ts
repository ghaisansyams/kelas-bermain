"use client";

import { useEffect, useState } from "react";

/**
 * True kalau sebuah proses sudah berjalan lebih lama dari `ms`. Dipakai untuk
 * menampilkan "masih memproses, mohon tunggu" pada tombol kirim, supaya
 * koneksi yang lambat tidak terlihat seperti halaman macet (dan pelanggan
 * tidak menekan tombolnya berkali-kali atau memuat ulang di tengah jalan).
 */
export function useSlowHint(active: boolean, ms = 3500): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!active) {
      setSlow(false);
      return;
    }
    const timer = setTimeout(() => setSlow(true), ms);
    return () => clearTimeout(timer);
  }, [active, ms]);
  return slow;
}
