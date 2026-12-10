import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import type { SerializedEditorState } from "lexical";
import { Section } from "@/components/Section";
import { RichText } from "@/components/RichText";
import { getPayloadClient } from "@/lib/payload";
import { siteConfig } from "@/lib/config";

/**
 * Статьи Справочника (/medikamentoznyj-abort/<slug>), хранящиеся в Payload
 * (коллекция Pages). В поле slug записи лежит полный путь
 * "medikamentoznyj-abort/<slug>", поэтому такие записи не пересекаются с
 * корневым маршрутом /[slug].
 *
 * Статические страницы Справочника (sroki, posle, bez-recepta,
 * protivopokazaniya) имеют приоритет над этим динамическим сегментом.
 */

export const dynamic = "force-dynamic";

const SECTION_PREFIX = "medikamentoznyj-abort";

interface PageDoc {
  title?: string | null;
  subtitle?: string | null;
  metaTitle?: string | null;
  metaDescription?: string | null;
  content?: SerializedEditorState | null;
  updatedAt?: string | null;
}

interface ReferencePageProps {
  params: Promise<{ slug: string }>;
}

async function findPage(slug: string): Promise<PageDoc | null> {
  const payload = await getPayloadClient();
  const result = await payload.find({
    collection: "pages",
    where: { slug: { equals: `${SECTION_PREFIX}/${slug}` } },
    limit: 1,
  });
  return (result.docs[0] as unknown as PageDoc) ?? null;
}

export async function generateMetadata({ params }: ReferencePageProps): Promise<Metadata> {
  const { slug } = await params;
  const page = await findPage(slug);
  if (!page) return {};

  const title = page.metaTitle || page.title || undefined;
  const description = page.metaDescription || undefined;
  const canonical = `/${SECTION_PREFIX}/${slug}/`;

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { title, description, type: "article", url: canonical },
  };
}

export default async function ReferencePage({ params }: ReferencePageProps) {
  const { slug } = await params;
  const page = await findPage(slug);
  if (!page) notFound();

  const isHub = slug === "preparaty";

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "MedicalWebPage",
      name: page.title,
      description: page.metaDescription || undefined,
      dateModified: page.updatedAt || undefined,
      publisher: { "@type": "Organization", name: siteConfig.legalName },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Главная", item: `${siteConfig.url}/` },
        {
          "@type": "ListItem",
          position: 2,
          name: "Медикаментозный аборт",
          item: `${siteConfig.url}/${SECTION_PREFIX}`,
        },
        ...(isHub
          ? []
          : [
              {
                "@type": "ListItem",
                position: 3,
                name: "Препараты",
                item: `${siteConfig.url}/${SECTION_PREFIX}/preparaty/`,
              },
            ]),
        { "@type": "ListItem", position: isHub ? 3 : 4, name: page.title },
      ],
    },
  ];

  return (
    <>
      {jsonLd.map((data, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
        />
      ))}

      <Section animate={false} className="pt-10 sm:pt-16 pb-8">
        <nav className="text-xs text-[var(--color-muted)] mb-6 flex items-center gap-1.5 flex-wrap">
          <Link href="/" className="hover:text-[var(--color-primary)]">Главная</Link>
          <span>/</span>
          <Link href={`/${SECTION_PREFIX}`} className="hover:text-[var(--color-primary)]">
            Медикаментозный аборт
          </Link>
          {!isHub && (
            <>
              <span>/</span>
              <Link
                href={`/${SECTION_PREFIX}/preparaty/`}
                className="hover:text-[var(--color-primary)]"
              >
                Препараты
              </Link>
            </>
          )}
        </nav>
        <div className="max-w-3xl">
          <h1 className="text-3xl sm:text-4xl font-semibold text-[var(--color-primary)] leading-tight">
            {page.title}
          </h1>
          {page.subtitle && (
            <p className="mt-4 text-lg text-[var(--color-muted)] leading-relaxed">
              {page.subtitle}
            </p>
          )}
        </div>
      </Section>

      {page.content && (
        <Section animate={false} className="pt-0">
          <div className="max-w-3xl">
            <RichText data={page.content} variant="cards" />
          </div>
        </Section>
      )}
    </>
  );
}
