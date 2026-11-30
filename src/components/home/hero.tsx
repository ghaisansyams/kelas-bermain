import { HeroComingSoon } from "@/components/home/hero-coming-soon";
import { HeroSlider } from "@/components/home/hero-slider";
import { Container } from "@/components/ui/container";
import { Sticker } from "@/components/home/stickers";
import { Drifter } from "@/components/ui/playful";
import { Reveal } from "@/components/ui/reveal";
import { Eyebrow } from "@/components/ui/section-heading";
import type { HeroSlide } from "@/lib/cms/hero";
import type { HomeHeroContent } from "@/lib/services/cms";

/** Splits the title so the highlighted word keeps its brand-coloured accent. */
function renderTitle(title: string, highlight: string) {
  if (!highlight) return title;
  const index = title.toLowerCase().indexOf(highlight.toLowerCase());
  if (index === -1) return title;
  return (
    <>
      {title.slice(0, index)}
      <span className="text-accent text-brand">{title.slice(index, index + highlight.length)}</span>
      {title.slice(index + highlight.length)}
    </>
  );
}

export function Hero({
  content,
  slides,
}: {
  content: HomeHeroContent;
  slides: HeroSlide[];
}) {
  return (
    <section className="relative overflow-hidden pb-4 pt-8 sm:pt-12 lg:pb-12 lg:pt-16">
      {/* Soft ambient colour — kept low-contrast so text stays crisp. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -left-24 -top-24 size-72 rounded-full bg-sun/18 blur-3xl sm:size-96" />
        <div className="absolute -right-20 top-40 size-72 rounded-full bg-brand/12 blur-3xl sm:size-96" />
        <div className="absolute bottom-0 left-1/3 size-64 rounded-full bg-pine/10 blur-3xl" />

        {/* Stiker: hanya di sudut kosong, tidak pernah di atas teks atau tombol.
            Di layar kecil cukup dua supaya halaman tidak ramai. */}
        <Sticker kind="star" color="yellow" rotate={12} className="right-6 top-9 size-7 lg:right-[7%] lg:top-4 lg:size-11" />
        <Sticker kind="confetti" className="right-[34%] top-3 hidden h-10 w-16 xl:block" delay={1.2} />
        <Sticker kind="cloud" color="cyan" rotate={-6} className="left-[45%] top-8 hidden h-10 w-16 lg:block" delay={0.6} />
        <Sticker kind="ball" color="green" rotate={-10} className="bottom-4 left-[1.5%] hidden size-11 xl:block" delay={2} />
        <Sticker kind="pencil" color="yellow" rotate={-14} className="bottom-3 right-[5%] hidden h-8 w-24 lg:block" delay={1.6} />
        {/* Lapisan ke dua: mengintip dari balik banner dan di tepi layar lebar. */}
        <Sticker kind="balloon" color="red" rotate={-12} className="left-[42%] top-[26%] hidden h-24 w-14 xl:block" delay={0.5} />
        <Sticker kind="rainbow" className="left-[1.5%] top-[44%] hidden h-14 w-28 2xl:block" delay={1.1} />
        <Sticker kind="butterfly" color="blue" rotate={10} className="right-[1%] top-[52%] hidden h-11 w-14 2xl:block" delay={0.9} />
        <Sticker kind="rocket" color="yellow" rotate={22} className="right-[3%] top-[22%] hidden h-24 w-14 2xl:block" delay={1.8} />
        <Sticker kind="crayon" color="blue" rotate={-8} className="bottom-[4%] left-[42%] hidden h-7 w-20 xl:block" delay={2.2} />
        <Drifter top="2%" seconds={80} offset={20} />
        <Drifter top="90%" seconds={95} offset={55} className="h-7 w-11" />
      </div>

      <Container>
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-6 xl:col-span-5">
            <Reveal>
              <Eyebrow plain className="text-[0.8125rem] sm:text-sm">
                {content.eyebrow}
              </Eyebrow>
            </Reveal>

            <Reveal delay={80}>
              <h1 className="mt-5 text-[2.1rem] leading-[1.08] font-extrabold text-ink sm:text-5xl lg:text-[3.4rem]">
                {renderTitle(content.title, content.highlight)}
              </h1>
            </Reveal>

            <Reveal delay={150}>
              <p className="mt-5 max-w-xl text-[0.9375rem] leading-relaxed text-muted sm:text-lg">
                {content.description}
              </p>
            </Reveal>

            <Reveal delay={300}>
              {/* Only the publishable fact here. Age range used to sit
                  alongside area — the team asked for it to be dropped from
                  Home specifically (it still shows on each event's detail
                  page, where it's actually decision-relevant). Participant
                  counts stay off entirely (PRD v2.0, R-05 / K-08). */}
              <dl className="mt-8 max-w-md border-t border-line pt-6">
                <div>
                  <dt className="sr-only">{content.statLabel}</dt>
                  <dd>
                    <span className="block text-2xl font-extrabold text-ink">
                      {content.statValue}
                    </span>
                    <span className="mt-0.5 block text-xs font-semibold uppercase tracking-wider text-muted">
                      {content.statLabel}
                    </span>
                  </dd>
                </div>
              </dl>
            </Reveal>

            {/* Pengisi ruang bekas tombol: deretan mainan anak, dekoratif saja. */}
            <Reveal delay={380}>
              <div aria-hidden className="relative mt-6 h-20 max-w-md sm:h-24">
                <Sticker kind="kite" color="red" rotate={-8} className="left-0 top-1 size-14 sm:size-16" />
                <Sticker kind="blocks" color="yellow" rotate={6} className="left-[24%] top-3 size-12 sm:size-14" delay={0.7} />
                <Sticker kind="smile" color="yellow" rotate={-6} className="left-[46%] top-0 size-12 sm:size-14" delay={1.3} />
                <Sticker kind="paperplane" color="blue" rotate={10} className="left-[66%] top-4 size-12 sm:size-14" delay={0.4} />
                <Sticker kind="flower" color="green" rotate={-4} className="right-0 top-1 size-12 sm:size-14" delay={1.8} />
              </div>
            </Reveal>
          </div>

          <div className="lg:col-span-6 xl:col-span-7">
            <Reveal delay={120} className="relative">
              {slides.length > 0 ? (
                <HeroSlider slides={slides} />
              ) : (
                <HeroComingSoon title={content.emptyTitle} description={content.emptyDescription} />
              )}
            </Reveal>
          </div>
        </div>
      </Container>
    </section>
  );
}
