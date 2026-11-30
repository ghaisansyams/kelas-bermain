import { DecorScene } from "@/components/ui/playful";
import { JoinStepsCollage } from "@/components/home/join-steps-collage";
import { Container } from "@/components/ui/container";
import { Reveal } from "@/components/ui/reveal";
import { SectionHeading } from "@/components/ui/section-heading";
import type { HeadingContent } from "@/lib/services/cms-website";

export function JoinSteps({
  heading,
  steps,
}: {
  heading: HeadingContent;
  steps: { title: string; description: string }[];
}) {
  return (
    <section className="relative isolate overflow-hidden py-16 sm:py-20">
      <DecorScene name="sectionD" />

      <Container>
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <SectionHeading
              stagger
              eyebrow={heading.eyebrow}
              title={heading.title}
              description={heading.description}
            />

            <ol className="mt-9 space-y-6">
              {steps.map((step, index) => (
                <Reveal key={step.title} delay={210 + index * 70} as="li" className="flex gap-4">
                  <span className="relative flex size-9 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-extrabold text-white">
                    {index + 1}
                    {index < steps.length - 1 ? (
                      <span
                        aria-hidden
                        className="absolute left-1/2 top-full h-6 w-px -translate-x-1/2 bg-line"
                      />
                    ) : null}
                  </span>
                  <span className="pt-1">
                    <span className="block text-base font-bold text-ink">{step.title}</span>
                    <span className="mt-1 block text-sm leading-relaxed text-muted">
                      {step.description}
                    </span>
                  </span>
                </Reveal>
              ))}
            </ol>
          </div>

          <JoinStepsCollage className="lg:col-span-7" />
        </div>
      </Container>
    </section>
  );
}
