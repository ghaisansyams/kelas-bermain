import type { Metadata } from "next";
import { CalendarCheck, CircleCheck, Percent, Share2, UserPlus, Wallet } from "lucide-react";
import { AffiliateApplicationForm } from "@/components/affiliate/affiliate-application-form";
import { PageHeader } from "@/components/layout/page-header";
import { AFFILIATE_DEFAULTS, AFFILIATE_STEP_DEFAULTS, PAGE_HEADINGS } from "@/lib/cms/home-defaults";
import { cmsText, getCollectionItems, getPageContent, toFields, toHeading } from "@/lib/services/cms-website";
import { Container } from "@/components/ui/container";
import { siteConfig } from "@/data/site";
import { COMMISSION_PER_PARTICIPANT } from "@/lib/config/affiliate";
import { formatRupiah } from "@/lib/utils/format";

export const metadata: Metadata = {
  title: "Jadi Affiliator",
  description:
    "Dapatkan penghasilan tambahan dengan membagikan kelas Kelas Bermain ke jaringanmu. Modal HP, komisi cair H-1 sebelum kegiatan.",
  alternates: { canonical: "/affiliate" },
  openGraph: {
    title: `Jadi Affiliator · ${siteConfig.name}`,
    description:
      "Bagikan kode pribadimu, dapatkan komisi setiap peserta yang mendaftar dan membayar.",
    url: `${siteConfig.url}/affiliate`,
  },
};

/** Ikon per urutan langkah; teksnya dari CMS (Judul Halaman → Halaman Affiliate → Langkah Affiliate). */
const STEP_ICONS = [UserPlus, Share2, Wallet, CalendarCheck, CircleCheck, CircleCheck, CircleCheck, CircleCheck];

export default async function AffiliatePage() {
  const [pages, stepItems] = await Promise.all([getPageContent("pages"), getCollectionItems("affiliate_steps")]);
  const heading = toHeading(pages.sections.affiliate, PAGE_HEADINGS.affiliate);
  const text = toFields(pages.sections.affiliate, AFFILIATE_DEFAULTS);
  const cmsSteps = stepItems
    .map((item) => ({ title: cmsText(item.content, "title"), description: cmsText(item.content, "description") }))
    .filter((step) => step.title);
  const steps = (cmsSteps.length > 0 ? cmsSteps : AFFILIATE_STEP_DEFAULTS(formatRupiah(COMMISSION_PER_PARTICIPANT))).map(
    (step, index) => ({ ...step, icon: STEP_ICONS[index] ?? CircleCheck }),
  );
  return (
    <>
      <PageHeader
        eyebrow={heading.eyebrow}
        title={heading.title}
        description={heading.description}
      />

      <Container className="py-10 sm:py-14">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-5">
            <ul className="space-y-4">
              {steps.map((step, index) => (
                <li
                  key={step.title}
                  className="flex gap-4 rounded-card border border-line bg-canvas-deep/40 p-5"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface text-brand">
                    <step.icon className="size-[1.125rem]" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-wider text-muted">
                      Langkah {index + 1}
                    </p>
                    <p className="mt-0.5 text-sm font-extrabold text-ink">{step.title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-muted">{step.description}</p>
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-4 flex gap-4 rounded-card border border-sun/30 bg-sun-soft/50 p-5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface text-sun-dark">
                <Percent className="size-[1.125rem]" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-ink">{text.bonusTitle}</p>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft">{text.bonusText}</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-card border border-line bg-surface p-5 shadow-soft sm:p-7">
              <h2 className="text-base font-extrabold text-ink sm:text-lg">{text.formTitle}</h2>
              <p className="mt-1 text-sm text-muted">{text.formNote}</p>
              <div className="mt-6">
                <AffiliateApplicationForm />
              </div>
            </div>
          </div>
        </div>
      </Container>
    </>
  );
}
