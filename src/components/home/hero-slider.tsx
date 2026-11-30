"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import type { HeroSlide } from "@/lib/cms/hero";
import { cn } from "@/lib/utils/cn";

const AUTOPLAY_MS = 4500;
const RESUME_AFTER_MS = 6000;
const SWIPE_THRESHOLD_PX = 40;

/**
 * Autoplay hero carousel. Cross-fades with a subtle scale rather than a hard
 * horizontal slide, so it reads as a photo gallery rather than an ad banner.
 * Pauses on hover/focus and after any manual interaction, then resumes; fully
 * static under prefers-reduced-motion.
 */
export function HeroSlider({ slides }: { slides: HeroSlide[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reducedMotionRef = useRef(false);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    reducedMotionRef.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  useEffect(() => {
    if (paused || reducedMotionRef.current || slides.length <= 1) return;
    const id = setInterval(() => {
      setIndex((current) => (current + 1) % slides.length);
    }, AUTOPLAY_MS);
    return () => clearInterval(id);
  }, [paused, slides.length]);

  useEffect(() => {
    return () => {
      if (resumeTimer.current) clearTimeout(resumeTimer.current);
    };
  }, []);

  const pauseThenResume = useCallback(() => {
    setPaused(true);
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    resumeTimer.current = setTimeout(() => setPaused(false), RESUME_AFTER_MS);
  }, []);

  const goTo = useCallback(
    (next: number) => {
      setIndex(((next % slides.length) + slides.length) % slides.length);
      pauseThenResume();
    },
    [slides.length, pauseThenResume],
  );

  const active = slides[index];
  if (!active) return null;
  // Slide tanpa event tujuan membuka daftar event, bukan alamat kosong.
  const target = active.eventSlug ? `/event/${active.eventSlug}` : "/event";

  return (
    <div
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(event) => {
        touchStartX.current = event.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(event) => {
        if (touchStartX.current === null) return;
        const delta = (event.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
        if (Math.abs(delta) > SWIPE_THRESHOLD_PX) {
          goTo(index + (delta < 0 ? 1 : -1));
        }
        touchStartX.current = null;
      }}
    >
      <div className="relative aspect-[5/4] overflow-hidden rounded-[1.75rem] bg-canvas-deep shadow-lift sm:aspect-[4/3.2] sm:rounded-[2rem] lg:aspect-[6/5]">
        {slides.map((slide, i) => (
          <div
            key={slide.id}
            aria-hidden={i !== index}
            className={cn(
              "absolute inset-0 transition-[opacity,transform] duration-700 ease-out motion-reduce:transition-none",
              i === index ? "scale-100 opacity-100" : "scale-[1.03] opacity-0",
            )}
          >
            <Image
              src={slide.image}
              alt={slide.alt}
              fill
              priority={i === 0}
              sizes="(max-width: 1024px) 100vw, 55vw"
              className="h-full w-full object-cover"
            />
          </div>
        ))}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/30 via-transparent to-transparent"
        />
        {/* Seluruh foto bisa diklik; panah, titik, dan kartu di bawah berada di atasnya. */}
        <Link href={target} aria-label={`Buka ${active.title}`} className="absolute inset-0" tabIndex={-1} />

        {slides.length > 1 ? (
          <>
            <button
              type="button"
              aria-label="Slide sebelumnya"
              onClick={() => goTo(index - 1)}
              className="absolute left-3 top-1/2 hidden size-9 -translate-y-1/2 items-center justify-center rounded-full bg-surface/80 text-ink shadow-soft backdrop-blur-sm transition hover:bg-surface sm:flex"
            >
              <ChevronLeft className="size-4" aria-hidden />
            </button>
            <button
              type="button"
              aria-label="Slide berikutnya"
              onClick={() => goTo(index + 1)}
              className="absolute right-3 top-1/2 hidden size-9 -translate-y-1/2 items-center justify-center rounded-full bg-surface/80 text-ink shadow-soft backdrop-blur-sm transition hover:bg-surface sm:flex"
            >
              <ChevronRight className="size-4" aria-hidden />
            </button>

            <div
              role="tablist"
              aria-label="Pilih slide hero"
              className="absolute bottom-2.5 right-2 flex sm:bottom-3.5"
            >
              {slides.map((slide, i) => (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={i === index}
                  aria-label={`Slide ${i + 1}: ${slide.title}`}
                  onClick={() => goTo(i)}
                  // Area sentuh 32px tinggi; titiknya sendiri tetap kecil.
                  className="group flex h-8 min-w-6 items-center justify-center px-1"
                >
                  <span
                    className={cn(
                      "block h-1.5 rounded-full transition-all duration-300",
                      i === index ? "w-5 bg-white" : "w-1.5 bg-white/50 group-hover:bg-white/70",
                    )}
                  />
                </button>
              ))}
            </div>
          </>
        ) : null}

        {/* Kartu kelas terdekat di dalam banner. Latarnya gelap-transparan, bukan
            putih, supaya menyatu dengan foto; lebar dibatasi agar tidak pernah
            menimpa titik-titik slide di kanan bawah. */}
        <Link
          href={target}
          className={cn(
            "group absolute bottom-3 left-3 flex max-w-[calc(100%-8.5rem)] items-center gap-3 rounded-2xl border border-white/20 bg-ink/40 p-3 text-white backdrop-blur-md",
            "transition-colors duration-300 hover:bg-ink/55",
            "sm:bottom-4 sm:left-4 sm:max-w-xs sm:p-3.5",
          )}
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white sm:size-11">
            <CalendarDays className="size-5" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-bold uppercase tracking-[0.14em] text-sun-soft">
              Kelas terdekat
            </span>
            <span className="mt-0.5 block truncate text-sm font-bold">{active.title}</span>
            <span className="mt-0.5 flex items-center gap-1 truncate text-xs text-white/75">
              <MapPin className="size-3 shrink-0" aria-hidden />
              <span className="truncate">
                {active.date} · {active.location}
              </span>
            </span>
          </span>
          <ArrowRight
            className="size-4 shrink-0 text-white/70 transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        </Link>
      </div>

    </div>
  );
}
