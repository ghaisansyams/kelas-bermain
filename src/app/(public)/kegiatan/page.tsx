import type { Metadata } from "next";
import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";
import { ActivityExplorer } from "@/components/kegiatan/activity-explorer";
import { PageHeader } from "@/components/layout/page-header";
import { EMPTY_STATE_DEFAULTS, PAGE_HEADINGS } from "@/lib/cms/home-defaults";
import { getPageContent, toFields, toHeading } from "@/lib/services/cms-website";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { siteConfig } from "@/data/site";
import { getActivities } from "@/lib/services/content";

export const metadata: Metadata = {
  title: "Kegiatan",
  description:
    "Dokumentasi kegiatan Kelas Bermain: kelas profesi, kuliner, alam, kreatif, dan kegiatan luar ruang untuk anak usia 3–15 tahun.",
  alternates: { canonical: "/kegiatan" },
  openGraph: {
    title: `Kegiatan · ${siteConfig.name}`,
    description:
      "Kelas profesi, kuliner, alam, dan kreatif yang sudah kami jalankan bersama anak-anak.",
    url: `${siteConfig.url}/kegiatan`,
  },
};

export default async function KegiatanPage() {
  const [activities, pages] = await Promise.all([
    getActivities(),
    getPageContent("pages"),
  ]);
  const heading = toHeading(pages.sections.kegiatan, PAGE_HEADINGS.kegiatan);
  const empty = toFields(pages.sections.kegiatan, EMPTY_STATE_DEFAULTS.kegiatan);
  const participants = activities.reduce(
    (total, item) => total + item.participants,
    0,
  );

  return (
    <>
      <PageHeader
        eyebrow={heading.eyebrow}
        title={heading.title}
        description={
          activities.length === 0 ? (
            heading.description
          ) : (
            <>
              {heading.description} Total{" "}
              <strong className="font-bold text-ink">
                {participants.toLocaleString("id-ID")} anak
              </strong>{" "}
              terlibat dalam {activities.length} kegiatan yang terdokumentasi di
              bawah ini.
            </>
          )
        }
      />

      <Container className="py-10 sm:py-14">
        {activities.length > 0 ? (
          <ActivityExplorer activities={activities} />
        ) : (
          <EmptyState
            title={empty.emptyTitle}
            description={empty.emptyDescription}
            action={
              <Link
                href="/event"
                className={buttonStyles({ variant: "secondary", size: "sm" })}
              >
                {empty.emptyButton}
              </Link>
            }
          />
        )}
      </Container>
    </>
  );
}
