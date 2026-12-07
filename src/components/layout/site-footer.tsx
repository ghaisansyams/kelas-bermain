import Link from "next/link";
import { Mail } from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import {
  FacebookIcon,
  InstagramIcon,
  ThreadsIcon,
  TiktokIcon,
  WhatsappIcon,
} from "@/components/brand/social-icons";
import { Logo } from "@/components/brand/logo";
import { Container } from "@/components/ui/container";
import { DecorScene, WaveEdge } from "@/components/ui/playful";
import { FOOTER_DEFAULTS } from "@/lib/cms/home-defaults";
import { footerNav, siteConfig, socialLinks } from "@/data/site";
import { certificatesEnabled } from "@/lib/features";

const socialIcons: Record<string, ComponentType<SVGProps<SVGSVGElement>>> = {
  instagram: InstagramIcon,
  whatsapp: WhatsappIcon,
  mail: Mail,
  threads: ThreadsIcon,
  tiktok: TiktokIcon,
  facebook: FacebookIcon,
};

export function SiteFooter({
  identity,
  content,
  texts = FOOTER_DEFAULTS,
  links,
}: {
  identity?: {
    name: string;
    logoUrl: string;
    description: string;
    email: string;
    whatsapp: string;
    social: { label: string; href: string; icon: string }[];
  };
  content?: {
    description: string;
    contactTitle: string;
    copyright: string;
    showWhatsapp: boolean;
  };
  /** Teks footer lain dari CMS (Website → Footer). */
  texts?: typeof FOOTER_DEFAULTS;
  /** Tautan kolom Jelajahi dari CMS; kosong berarti memakai daftar bawaan. */
  links?: { label: string; href: string }[];
}) {
  const year = new Date().getFullYear();
  const email = identity?.email || siteConfig.email;
  const instagramUrl =
    identity?.social.find((item) => item.icon === "instagram")?.href || "https://instagram.com/kelasbermain.id";
  const instagramHandle = `@${instagramUrl.replace(/\/+$/, "").split("/").pop()?.replace(/^@/, "") ?? "kelasbermain.id"}`;

  // Alamat akun media sosial diambil dari CMS (Website → Identitas Website) kalau diisi;
  // yang belum diisi memakai alamat bawaan.
  const socials = socialLinks.map((social) => ({
    ...social,
    href:
      social.icon === "mail"
        ? `mailto:${email}`
        : identity?.social.find((item) => item.icon === social.icon)?.href || social.href,
  }));

  return (
    <footer className="relative isolate mt-24 overflow-hidden bg-canvas-deep/60">
      <DecorScene name="footer" />
      <WaveEdge edge="top" shape="scallop" />
      <Container className="pb-14 pt-20 lg:pb-16 lg:pt-24">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-5 lg:col-span-4">
            <Logo imageUrl={identity?.logoUrl} name={identity?.name} />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">
              {content?.description || identity?.description || siteConfig.description}
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {socials.map((social) => {
                const Icon = socialIcons[social.icon] ?? Mail;
                const tile =
                  "inline-flex size-11 items-center justify-center rounded-xl border border-line bg-surface text-ink-soft";
                const label = `${social.label} — ${social.handle}`;

                // A channel without a URL stays a plain tile rather than a
                // link that goes nowhere.
                if (!social.href) {
                  return (
                    <span key={social.label} className={tile} title={label}>
                      <Icon className="kb-wiggle-icon size-[1.125rem]" aria-hidden />
                      <span className="sr-only">{label}</span>
                    </span>
                  );
                }

                const external = social.href.startsWith("http");
                return (
                  <a
                    key={social.label}
                    href={social.href}
                    aria-label={label}
                    {...(external
                      ? { target: "_blank", rel: "noopener noreferrer" }
                      : {})}
                    className={`${tile} transition-colors hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink`}
                  >
                    <Icon className="kb-wiggle-icon size-[1.125rem]" aria-hidden />
                  </a>
                );
              })}
            </div>
          </div>

          {footerNav.map((group) => {
            const base = links && links.length > 0 ? links : group.links;
            return {
              ...group,
              title: texts.exploreTitle || group.title,
              // Halaman unduh sertifikat hanya ada kalau fiturnya dinyalakan.
              links:
                certificatesEnabled && !base.some((link) => link.href === "/sertifikat")
                  ? [...base, { href: "/sertifikat", label: "Unduh Sertifikat" }]
                  : base,
            };
          }).map((group) => (
            <nav key={group.title} className="md:col-span-3 lg:col-span-2" aria-label={group.title}>
              <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-ink">
                {group.title}
              </h2>
              <ul className="mt-4 flex flex-col gap-2.5">
                {group.links.map((link) => (
                  <li key={link.href + link.label}>
                    <Link
                      href={link.href}
                      className="text-sm text-muted transition-colors hover:text-brand"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          <div className="md:col-span-12 lg:col-span-4">
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-ink">
              {content?.contactTitle || "Hubungi Kami"}
            </h2>
            <div className="mt-4 space-y-3 text-sm text-muted">
              <p>
                <a
                  href={`mailto:${email}`}
                  className="font-semibold text-ink transition-colors hover:text-brand"
                >
                  {email}
                </a>
              </p>
              <p className="leading-relaxed">
                {texts.areaLabel}:{" "}
                <span className="font-semibold text-ink">{texts.serviceArea}</span>
                <br />
                {texts.locationNote}
              </p>
              <p className="text-xs">{texts.officeHours}</p>
              <p className="text-xs leading-relaxed">
                {texts.dmNote}{" "}
                <a
                  href={instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-brand hover:underline"
                >
                  {instagramHandle}
                </a>
                .
              </p>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-line pt-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>
            {content?.copyright ||
              `© ${year} ${identity?.name || siteConfig.name}. Seluruh hak cipta dilindungi.`}
          </p>
          <p>{texts.credit}</p>
        </div>
      </Container>
    </footer>
  );
}
