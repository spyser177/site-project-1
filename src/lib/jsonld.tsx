import { siteConfig } from "@/lib/config";

export type Crumb = { name: string; path: string };

export function breadcrumbJsonLd(crumbs: Crumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Главная", path: "/" }, ...crumbs].map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: `${siteConfig.url}${c.path}`,
    })),
  };
}

export function webApplicationJsonLd(opts: { name: string; description: string; path: string }) {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: opts.name,
    description: opts.description,
    url: `${siteConfig.url}${opts.path}`,
    applicationCategory: "HealthApplication",
    operatingSystem: "Any",
    inLanguage: "ru",
    offers: { "@type": "Offer", price: "0", priceCurrency: "RUB" },
  };
}

export function collectionPageJsonLd(opts: { name: string; description: string; path: string; items: Crumb[] }) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: opts.name,
    description: opts.description,
    url: `${siteConfig.url}${opts.path}`,
    mainEntity: {
      "@type": "ItemList",
      itemListElement: opts.items.map((c, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: c.name,
        url: `${siteConfig.url}${c.path}`,
      })),
    },
  };
}

export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
