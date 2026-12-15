import type { Metadata } from "next";

const TITLE_SUFFIX = / \| Феминформ$/;

/**
 * Достраивает openGraph/twitter из title, description и canonical страницы,
 * чтобы соцтеги были уникальными и не наследовали значения главной.
 */
export function withSocial(
  meta: Metadata,
  type: "website" | "article" = "website",
): Metadata {
  const title =
    typeof meta.title === "string" ? meta.title.replace(TITLE_SUFFIX, "") : undefined;
  const description = meta.description ?? undefined;
  const canonical = meta.alternates?.canonical;
  const url = typeof canonical === "string" ? canonical.replace(/(.)\/$/, "$1") : undefined;

  return {
    ...meta,
    openGraph: {
      type,
      locale: "ru_RU",
      siteName: "Феминформ",
      title,
      description,
      url,
    },
    twitter: { card: "summary", title, description },
  };
}
