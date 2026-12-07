import { DecorScene, WaveEdge } from "@/components/ui/playful";
import { Clapperboard, Play } from "lucide-react";
import { YoutubeModal } from "@/components/media/youtube-modal";
import { Container } from "@/components/ui/container";
import { Reveal } from "@/components/ui/reveal";
import { SectionHeading } from "@/components/ui/section-heading";
import type { HeadingContent } from "@/lib/services/cms-website";
import type { Testimonial } from "@/lib/types";
import { getYoutubeThumbnail } from "@/lib/utils/youtube";

export function Testimonials({
  items,
  heading,
}: {
  items: Testimonial[];
  heading: HeadingContent;
}) {
  return (
    <section className="relative isolate overflow-hidden bg-canvas-deep/50 py-20 sm:py-24">
      <DecorScene name="sectionB" />
      <WaveEdge edge="top" shape="scallop" />
      <WaveEdge edge="bottom" shape="wave" />

      <Container>
        <SectionHeading
          eyebrow={heading.eyebrow}
          title={heading.title}
          description={heading.description}
          align="center"
          className="mx-auto"
        />

        <div className="no-scrollbar mt-10 flex gap-5 overflow-x-auto pb-2 sm:grid sm:grid-cols-2 sm:overflow-visible sm:pb-0 lg:grid-cols-4">
          {items.map((item, index) => (
            <Reveal
              key={item.id}
              delay={index * 70}
              className="w-[15.5rem] shrink-0 sm:w-auto"
            >
              <TestimonialVideoCard testimonial={item} />
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  );
}

function TestimonialVideoCard({ testimonial }: { testimonial: Testimonial }) {
  const video = testimonial.video;
  // Sampul: gambar yang diisi admin, atau yang diturunkan dari tautan YouTube.
  // Video berkas tanpa gambar sampul memperlihatkan bingkai pertamanya sendiri.
  const thumbnail = video
    ? (video.thumbnail ?? (video.youtubeUrl ? getYoutubeThumbnail(video.youtubeUrl) : null))
    : null;

  return (
    <figure
      className={`flex h-full flex-col overflow-hidden rounded-card border border-line bg-surface shadow-soft ${
        video
          ? "transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-lift"
          : ""
      }`}
    >
      {!video ? (
        // Belum ada rekaman: kartunya tetap tampil, tetapi jelas belum bisa diputar.
        <div className="relative flex aspect-video w-full flex-col items-center justify-center gap-2.5 bg-gradient-to-br from-canvas-deep to-line-soft">
          <span
            aria-hidden
            className="flex size-12 items-center justify-center rounded-full bg-surface text-ink-soft shadow-soft"
          >
            <Clapperboard className="size-5" />
          </span>
          <span className="rounded-pill bg-sun-soft px-3 py-1 text-xs font-bold text-sun-dark">
            Segera hadir
          </span>
        </div>
      ) : (
        <YoutubeModal
          youtubeUrl={video.youtubeUrl}
          fileUrl={video.fileUrl}
          title={`Cerita ${testimonial.name}${testimonial.eventTitle ? ` — ${testimonial.eventTitle}` : ""}`}
          triggerLabel={`Putar video cerita ${testimonial.name}`}
          triggerClassName="group/video relative block aspect-video w-full overflow-hidden bg-ink"
        >
          {thumbnail ? (
            // eslint-disable-next-line @next/next/no-img-element -- external YouTube thumbnail, not an optimizable local asset
            <img
              src={thumbnail}
              alt=""
              aria-hidden
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover/video:scale-[1.03]"
            />
          ) : video.fileUrl ? (
            // Tanpa gambar sampul: bingkai awal videonya. preload=metadata hanya memuat
            // bagian kecil di depan berkas, bukan seluruh video, saat beranda dibuka.
            <video
              src={`${video.fileUrl}#t=0.5`}
              muted
              playsInline
              preload="metadata"
              aria-hidden
              tabIndex={-1}
              className="pointer-events-none h-full w-full object-cover"
            />
          ) : null}
          <div
            aria-hidden
            className="absolute inset-0 bg-ink/25 transition-colors group-hover/video:bg-ink/35"
          />
          <span
            aria-hidden
            className="absolute left-1/2 top-1/2 flex size-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-brand shadow-lift transition-transform duration-200 group-hover/video:scale-110"
          >
            <Play className="ml-0.5 size-5 fill-current" aria-hidden />
          </span>
          {video.duration ? (
            <span
              aria-hidden
              className="absolute bottom-2 right-2 rounded-pill bg-ink/75 px-2 py-0.5 text-xs font-bold text-white"
            >
              {video.duration}
            </span>
          ) : null}
        </YoutubeModal>
      )}

      <figcaption className="flex flex-1 flex-col gap-1.5 p-5">
        <span className="text-sm font-bold text-ink">{testimonial.name}</span>
        {testimonial.eventTitle ? (
          <span className="text-xs font-semibold text-brand">
            {testimonial.eventTitle}
          </span>
        ) : null}
        <blockquote className="mt-1 line-clamp-2 text-sm leading-relaxed text-ink-soft">
          &ldquo;{testimonial.quote}&rdquo;
        </blockquote>
      </figcaption>
    </figure>
  );
}
