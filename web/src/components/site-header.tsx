import { Link } from "@tanstack/react-router";
import { Menu } from "lucide-react";

import { AccountStatus } from "@/components/account-status";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { siteLinks } from "@/components/site-links";
import { homeCopy } from "@/content/home";
import { shellCopy, type SiteLanguage } from "@/content/site-shell";

/** Sits over the hero of the home page, and on a black bar everywhere else. */
export function SiteHeader({
  overlay = false,
  language = "es",
}: {
  overlay?: boolean;
  language?: SiteLanguage;
}) {
  const copy = shellCopy[language];

  return (
    <header
      className={
        overlay
          ? "absolute inset-x-0 top-0 z-40 border-b border-hero-foreground/20"
          : "bg-foreground"
      }
    >
      <a
        href="#contenido"
        className="sr-only rounded-lg bg-background px-5 py-3 font-semibold text-foreground focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50"
      >
        {copy.skip}
      </a>
      <div className="mx-auto flex h-20 max-w-[90rem] items-center justify-between px-5 sm:px-8 lg:px-12">
        <Link to="/" className="flex text-hero-foreground" aria-label={copy.home}>
          <Logo />
        </Link>
        {/* The menu leads to pages that are only in Spanish. */}
        {language === "es" && (
          <>
            <nav className="hidden items-center gap-9 md:flex" aria-label="Navegación principal">
              {siteLinks.map(({ label, ...link }) => (
                <Link
                  key={label}
                  {...link}
                  className="text-xs font-semibold uppercase text-hero-foreground transition-opacity hover:opacity-60"
                >
                  {label}
                </Link>
              ))}
              <AccountStatus className="text-hero-foreground" />
            </nav>
            <Sheet>
              <SheetTrigger asChild>
                <Button
                  variant="heroGhost"
                  size="icon"
                  className="min-h-11 min-w-11 md:hidden"
                  aria-label={homeCopy.navigation.openMenu}
                >
                  <Menu />
                </Button>
              </SheetTrigger>
              <SheetContent className="border-foreground bg-background px-7 pt-16 [&>button>span]:after:content-['Cerrar'] [&>button>span]:text-[0px] [&>button>span]:after:text-xs">
                <SheetHeader className="text-left">
                  <SheetTitle>
                    <Logo />
                  </SheetTitle>
                  <SheetDescription>{homeCopy.navigation.menuTitle}</SheetDescription>
                </SheetHeader>
                <nav
                  className="mt-14 flex flex-col border-t border-border"
                  aria-label="Navegación móvil"
                >
                  {siteLinks.map(({ label, ...link }) => (
                    <SheetClose asChild key={label}>
                      <Link
                        {...link}
                        className="border-b border-border py-6 font-display text-3xl font-bold"
                      >
                        {label}
                      </Link>
                    </SheetClose>
                  ))}
                </nav>
                <AccountStatus className="mt-8 justify-between" />
              </SheetContent>
            </Sheet>
          </>
        )}
      </div>
    </header>
  );
}
