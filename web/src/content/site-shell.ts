import type { LegalPath } from "@/content/legal";

export type SiteLanguage = "es" | "en";

type ShellCopy = {
  home: string;
  skip: string;
  footerNavigation: string;
  legalLinks: Record<LegalPath, string>;
  copyright: string;
};

/** Texts around the pages. Only the legal pages are in English for now. */
export const shellCopy: Record<SiteLanguage, ShellCopy> = {
  es: {
    home: "WWOAH, inicio",
    skip: "Saltar al contenido",
    footerNavigation: "Navegación del pie de página",
    legalLinks: {
      "/privacy": "Privacidad",
      "/terms": "Términos",
      "/community-rules": "Normas",
      "/legal": "Aviso legal",
      "/child-safety": "Protección de menores",
      "/delete-account": "Borrar cuenta",
    },
    copyright: "© 2026 WWOAH. Todos los derechos reservados.",
  },
  en: {
    home: "WWOAH, home",
    skip: "Skip to content",
    footerNavigation: "Footer navigation",
    legalLinks: {
      "/privacy": "Privacy",
      "/terms": "Terms",
      "/community-rules": "Rules",
      "/legal": "Legal notice",
      "/child-safety": "Child safety",
      "/delete-account": "Delete account",
    },
    copyright: "© 2026 WWOAH. All rights reserved.",
  },
};
