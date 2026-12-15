import type { Metadata } from "next";
import { withSocial } from "@/lib/seo";
import Image from "next/image";
import Link from "next/link";
import { JsonLd, breadcrumbJsonLd, webApplicationJsonLd } from "@/lib/jsonld";
import { Section } from "@/components/Section";
import { SectionHeading } from "@/components/SectionHeading";
import { PregnancyCalculator } from "@/components/PregnancyCalculator";

export const metadata: Metadata = withSocial({
  title: "Калькулятор беременности — рассчитать срок и дату родов",
  description:
    "Бесплатный калькулятор беременности онлайн: рассчитайте текущий срок, предполагаемую дату родов (ПДР) и дату выхода в декретный отпуск по дате последней менструации.",
  alternates: { canonical: "/kalculator-beremennosti" },
});
// SSR на каждый запрос (как и другие страницы — см. next.config.ts/headers()).
// Без этого Next.js пререндерит страницу статически при сборке и "запекает"
// в HTML значение NEXT_PUBLIC_SITE_PHONE из Header/Footer на момент билда —
// Cache-Control: no-store тут не поможет, т.к. HTML уже статичен.
export const dynamic = "force-dynamic";

export default function PregnancyCalculatorPage() {
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Калькуляторы", path: "/calculators" }, { name: "Калькулятор беременности", path: "/kalculator-beremennosti" }])} />
      <JsonLd data={webApplicationJsonLd({ name: "Калькулятор беременности", description: "Бесплатный калькулятор беременности онлайн: текущий срок, предполагаемая дата родов (ПДР) и дата выхода в декретный отпуск по дате последней менструации.", path: "/kalculator-beremennosti" })} />
    <Section animate={false} className="pt-14 sm:pt-20">
      <SectionHeading
        as="h1"
        eyebrow="Калькулятор"
        title="Калькулятор беременности"
        description="Рассчитайте срок беременности и предполагаемую дату родов. Все расчёты основаны на дате последней менструации."
      />

      <div className="grid md:grid-cols-2 gap-10 items-start">
        <div className="order-1 md:order-2">
          <Image
            src="/images/doctor-documents.jpg"
            alt="Медицинский специалист изучает документы"
            width={640}
            height={480}
            className="w-full h-auto rounded-2xl object-cover"
            sizes="(max-width: 768px) 100vw, 50vw"
          />
        </div>

        <div className="order-2 md:order-1">
          <PregnancyCalculator />
        </div>
      </div>

      <div className="mt-10 max-w-3xl mx-auto text-center text-sm text-[var(--color-muted)]">
        <p>
          Узнайте больше о медикаментозном прерывании беременности в разделе{" "}
          <Link href="/stati" className="underline text-[var(--color-primary)] hover:text-[var(--color-accent-dark)]">
            «Статьи»
          </Link>{" "}
          или уточните детали на странице{" "}
          <Link href="/kontakty" className="underline text-[var(--color-primary)] hover:text-[var(--color-accent-dark)]">
            «Контакты»
          </Link>
          .
        </p>
        <p className="mt-2">
          Смотрите также:{" "}
          <Link
            href="/test-na-beremennost"
            className="underline text-[var(--color-primary)] hover:text-[var(--color-accent-dark)]"
          >
            Тест на беременность →
          </Link>
        </p>
      </div>
    </Section>
    </>
  );
}
