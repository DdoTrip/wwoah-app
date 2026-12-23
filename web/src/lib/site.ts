export const SITE_URL = "https://example.com";

type PageSeo = {
  title: string;
  description: string;
  /** Path with a leading slash. It becomes the canonical URL. */
  path: string;
  image?: { url: string; width?: number; height?: number; alt: string } | undefined;
  type?: "website" | "article" | "profile" | "video.other";
  noindex?: boolean;
  /** The same page in each language, for search engines. */
  languages?: { es: string; en: string } | undefined;
};

const DEFAULT_IMAGE = {
  url: `${SITE_URL}/og-image.png`,
  width: 1200,
  height: 630,
  alt: "WWOAH. SEE IT. DO IT. WOAH.",
};

/** Title, description, canonical URL and sharing preview of a page. */
export function pageHead({
  title,
  description,
  path,
  image = DEFAULT_IMAGE,
  type = "website",
  noindex = false,
  languages,
}: PageSeo) {
  const url = `${SITE_URL}${path}`;

  return {
    meta: [
      { title },
      { name: "description", content: description },
      ...(noindex ? [{ name: "robots", content: "noindex" }] : []),
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: type },
      { property: "og:url", content: url },
      { property: "og:image", content: image.url },
      ...(image.width && image.height
        ? [
            { property: "og:image:width", content: String(image.width) },
            { property: "og:image:height", content: String(image.height) },
          ]
        : []),
      { property: "og:image:alt", content: image.alt },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: image.url },
    ],
    links: [
      { rel: "canonical", href: url },
      ...Object.entries(languages ?? {}).map(([language, languagePath]) => ({
        rel: "alternate",
        hrefLang: language,
        href: `${SITE_URL}${languagePath}`,
      })),
    ],
  };
}
