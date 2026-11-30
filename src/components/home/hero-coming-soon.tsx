import Link from "next/link";
import { ArrowRight, CalendarClock } from "lucide-react";
import { Sticker } from "@/components/home/stickers";

/**
 * Pengganti banner kalau belum ada event tayang. Bingkainya sama persis
 * dengan HeroSlider supaya tata letak beranda tidak melompat saat event
 * pertama ditayangkan.
 */
export function HeroComingSoon({ title, description }: { title: string; description: string }) {
  return (
    <div className="relative aspect-[5/4] overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-brand via-brand-dark to-brand-ink shadow-lift sm:aspect-[4/3.2] sm:rounded-[2rem] lg:aspect-[6/5]">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -right-16 -top-16 size-64 rounded-full bg-sun/30 blur-3xl" />
        <div className="absolute -bottom-20 -left-10 size-64 rounded-full bg-white/10 blur-3xl" />
        <Sticker kind="star" color="yellow" rotate={14} className="right-[8%] top-[10%] size-10 sm:size-14" />
        <Sticker kind="cloud" color="cyan" rotate={-6} className="left-[8%] top-[12%] h-9 w-14 sm:h-12 sm:w-20" delay={0.8} />
        <Sticker kind="rocket" color="yellow" rotate={20} className="bottom-[12%] right-[8%] h-20 w-12 sm:h-28 sm:w-16" delay={0.4} />
        <Sticker kind="balloon" color="blue" rotate={-10} className="bottom-[14%] left-[8%] h-20 w-12 sm:h-28 sm:w-16" delay={1.2} />
      </div>

      <div className="relative flex h-full flex-col items-center justify-center px-8 text-center text-white sm:px-14">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-sm">
          <CalendarClock className="size-7" aria-hidden />
        </span>
        <p className="mt-5 text-xs font-bold uppercase tracking-[0.2em] text-sun-soft">Coming soon</p>
        <h2 className="mt-2 text-3xl leading-tight font-extrabold sm:text-4xl">{title}</h2>
        <p className="mt-3 max-w-sm text-[0.9375rem] leading-relaxed text-white/80">{description}</p>
        <Link
          href="/update"
          className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-pill bg-white px-5 text-sm font-bold text-brand-ink transition-colors hover:bg-sun-soft"
        >
          Lihat Update
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
