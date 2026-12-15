import type { MetadataRoute } from "next";
import { getPayloadClient } from "@/lib/payload";
import { siteConfig } from "@/lib/config";

/**
 * Автоматический sitemap.xml (встроенный API Next.js).
 *
 * Статьи берутся напрямую из коллекции Payload "articles" (а не из
 * устаревшей Prisma-таблицы Article, которая больше не используется
 * страницами /stati/<slug> — см. src/app/(site)/stati/[slug]/page.tsx).
 * Для дат используем publishedAt, при отсутствии — updatedAt.
 *
 * force-dynamic: на этапе `next build` БД недоступна (контейнер builder не
 * подключён к сети с Postgres), поэтому список статей читается в runtime
 * при каждом запросе /sitemap.xml, а не предрендеривается статически.
 */
export const dynamic = "force-dynamic";

async function getArticleRoutes() {
  try {
    const payload = await getPayloadClient();
    const { docs: articles } = await payload.find({
      collection: "articles",
      where: { isPublished: { equals: true } },
      limit: 0,
      depth: 0,
      select: { slug: true, publishedAt: true, updatedAt: true },
    });

    return (
      articles as unknown as {
        slug: string;
        publishedAt?: string | null;
        updatedAt?: string | null;
      }[]
    ).map((article) => ({
      url: `${siteConfig.url}/stati/${article.slug}`,
      lastModified: new Date(article.publishedAt || article.updatedAt || Date.now()),
      changeFrequency: "yearly" as const,
      priority: 0.6,
    }));
  } catch (error) {
    console.warn("[sitemap] Не удалось получить список статей", error);
    return [];
  }
}

async function getReferenceRoutes() {
  try {
    const payload = await getPayloadClient();
    const { docs } = await payload.find({
      collection: "pages",
      where: { slug: { like: "medikamentoznyj-abort/" } },
      limit: 0,
      depth: 0,
      select: { slug: true, updatedAt: true },
    });

    return (docs as unknown as { slug: string; updatedAt?: string | null }[]).map((page) => ({
      url: `${siteConfig.url}/${page.slug}`,
      lastModified: new Date(page.updatedAt || Date.now()),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    }));
  } catch (error) {
    console.warn("[sitemap] Не удалось получить страницы справочника", error);
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // lastModified для статических страниц не указываем (не время сборки)
  const staticRoutes = [
    { path: "/", priority: 1 },
    { path: "/medikamentoznyj-abort", priority: 0.9 },
    { path: "/medikamentoznyj-abort/sroki", priority: 0.8 },
    { path: "/medikamentoznyj-abort/posle", priority: 0.8 },
    { path: "/medikamentoznyj-abort/bez-recepta", priority: 0.8 },
    { path: "/medikamentoznyj-abort/protivopokazaniya", priority: 0.8 },
    { path: "/stati", priority: 0.7 },
    { path: "/kalculator-beremennosti", priority: 0.8 },
    { path: "/calculators", priority: 0.8 },
    { path: "/test-na-beremennost", priority: 0.8 },
    { path: "/o-nas", priority: 0.7 },
    { path: "/kontakty", priority: 0.7 },
    { path: "/privacy-policy", priority: 0.3 },
  ].map(({ path, priority }) => ({
    url: `${siteConfig.url}${path}`,
    changeFrequency: "monthly" as const,
    priority,
  }));

  const articleRoutes = await getArticleRoutes();
  const referenceRoutes = await getReferenceRoutes();

  const unique = new Map<string, MetadataRoute.Sitemap[number]>();
  for (const entry of [...staticRoutes, ...referenceRoutes, ...articleRoutes]) {
    const url = entry.url.length > 1 ? entry.url.replace(/\/+$/, "") : entry.url;
    if (!unique.has(url)) unique.set(url, { ...entry, url });
  }
  return [...unique.values()];
}
