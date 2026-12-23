import { homeCopy } from "@/content/home";

/** Links of the header, the mobile menu and the footer. */
export const siteLinks = [
  { to: "/", hash: "como-funciona", label: homeCopy.navigation.howItWorks },
  { to: "/creators", label: homeCopy.navigation.creators },
  { to: "/", hash: "acceso-anticipado", label: homeCopy.navigation.earlyAccess },
] as const;
