import { Link } from "@tanstack/react-router";

import { Logo } from "@/components/brand/logo";
import { siteLinks } from "@/components/site-links";
import { LEGAL_TRANSLATIONS, type LegalPath } from "@/content/legal";
import { shellCopy, type SiteLanguage } from "@/content/site-shell";

const linkClass = "inline-flex min-h-11 items-center hover:text-primary";

export function SiteFooter({ language = "es" }: { language?: SiteLanguage }) {
  const copy = shellCopy[language];
  const legalPaths = Object.keys(LEGAL_TRANSLATIONS) as LegalPath[];

  return (
    <footer className="bg-foreground text-background">
      <div className="mx-auto max-w-[90rem] px-5 py-12 sm:px-8 lg:px-12">
        <div className="flex flex-col justify-between gap-10 border-b border-background/20 pb-10 md:flex-row md:items-end">
          <div>
            <Logo size="lg" />
            <p className="mt-3 text-xs font-bold uppercase text-background/70">
              SEE IT. DO IT. WOAH.
            </p>
          </div>
          <nav className="flex flex-wrap gap-x-7 text-sm" aria-label={copy.footerNavigation}>
            {/* These pages are only in Spanish. */}
            {language === "es" &&
              siteLinks.map(({ label, ...link }) => (
                <Link key={label} {...link} className={linkClass}>
                  {label}
                </Link>
              ))}
            {legalPaths.map((path) => (
              <Link
                key={path}
                to={language === "es" ? path : LEGAL_TRANSLATIONS[path]}
                className={linkClass}
              >
                {copy.legalLinks[path]}
              </Link>
            ))}
          </nav>
        </div>
        <p className="pt-7 text-xs text-background/60">{copy.copyright}</p>
      </div>
    </footer>
  );
}
