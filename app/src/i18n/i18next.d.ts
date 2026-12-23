import "i18next";

import type { en } from "@/i18n/resources";

/** A key that does not exist is a type error. */
declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "translation";
    resources: { translation: typeof en };
  }
}
