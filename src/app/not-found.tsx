import Link from "next/link";
import { Compass, Home } from "lucide-react";
import { LogoLockup } from "@/components/brand/logo";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { buttonStyles } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { DecorScene } from "@/components/ui/playful";
import { mainNav } from "@/data/site";
import { FOOTER_DEFAULTS, HEADER_DEFAULTS, NOT_FOUND_DEFAULTS } from "@/lib/cms/home-defaults";
import { getNavigationItems } from "@/lib/services/cms";
import {
  cmsText,
  getCollectionItems,
  getPageContent,
  toFields,
  toFooterContent,
  toSiteIdentity,
} from "@/lib/services/cms-website";

export default async function NotFound() {
  const [navItems, global, footerLinkItems] = await Promise.all([
    getNavigationItems(),
    getPageContent("global"),
    getCollectionItems("footer_links"),
  ]);
  const text = toFields(global.sections.errors, NOT_FOUND_DEFAULTS);
  // Header dan footer sama dengan halaman lain, termasuk isian CMS-nya.
  const identity = toSiteIdentity(global.sections.identity);
  const footerLinks = footerLinkItems
    .map((item) => ({ label: cmsText(item.content, "label"), href: cmsText(item.content, "href") }))
    .filter((link) => link.label && link.href);

  return (
    <div className="kb-public contents">
      <SiteHeader navItems={navItems} identity={identity} labels={toFields(global.sections.header, HEADER_DEFAULTS)} />
      <div className="relative isolate flex-1 overflow-hidden">
      <DecorScene name="lost" />
      <Container
        as="main"
        className="flex min-h-[70vh] max-w-2xl flex-1 flex-col items-center justify-center py-16 text-center"
      >
      <LogoLockup className="h-24 motion-safe:animate-float-slow" />

      <p className="mt-8 text-6xl font-extrabold tracking-tight text-brand sm:text-7xl">404</p>
      <h1 className="mt-3 text-2xl font-extrabold text-ink sm:text-3xl">{text.title}</h1>
      <p className="mt-3 max-w-md text-[0.9375rem] leading-relaxed text-muted">{text.description}</p>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link href="/" className={buttonStyles({ size: "lg", className: "w-full sm:w-auto" })}>
          <Home className="size-4" aria-hidden />
          {text.homeLabel}
        </Link>
        <Link
          href="/event"
          className={buttonStyles({
            variant: "secondary",
            size: "lg",
            className: "w-full sm:w-auto",
          })}
        >
          <Compass className="size-4" aria-hidden />
          {text.eventLabel}
        </Link>
      </div>

      <nav aria-label="Navigasi alternatif" className="mt-10 border-t border-line pt-6">
        <ul className="flex flex-wrap justify-center gap-x-5 gap-y-2">
          {mainNav.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className="text-sm font-semibold text-muted transition-colors hover:text-brand"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      </Container>
      </div>
      <SiteFooter
        identity={identity}
        content={toFooterContent(global.sections.footer)}
        texts={toFields(global.sections.footer, FOOTER_DEFAULTS)}
        links={footerLinks}
      />
    </div>
  );
}
