import {
  convertLexicalToHTML,
  defaultHTMLConverters,
  type HTMLConverters,
} from "@payloadcms/richtext-lexical/html";
import type { SerializedEditorState } from "lexical";
import type { MediaLike } from "@/lib/media";
import { getMediaSrcSet, RESPONSIVE_SIZES_ATTR } from "@/lib/media";
import { MermaidEnhancer } from "@/components/MermaidEnhancer";

/**
 * Рендер richText-поля Payload (Lexical) в стилизованный HTML.
 *
 * Используется вместо старого `ArticleContent + textToBlocks`, который был
 * заточен под Prisma-поле `content: string` с самодельной markdown-подобной
 * разметкой. Контент в Payload хранится как сериализованное состояние
 * Lexical-редактора, поэтому конвертируется штатным конвертером пакета
 * `@payloadcms/richtext-lexical/html`.
 *
 * Классы для h2/h3/p/ul/blockquote и т.д. заданы в globals.css в блоке
 * `.payload-richtext …`, чтобы визуально совпадать со старым ArticleContent.
 *
 * Конвертер для узла `upload` переопределён: вместо стандартного
 * <picture>/<source media="..."> (который перечисляет изображения как
 * breakpoints, а не варианты плотности) рендерим обычный <img> с
 * srcset/sizes по ширине (480/768/1200w) — так браузер сам выбирает
 * подходящий по ширине вьюпорта файл (mobile/tablet/desktop) без лишней
 * загрузки «десктопной» картинки на телефоне.
 */
function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

const responsiveUploadConverter: HTMLConverters = {
  upload: ({ node }) => {
    const uploadNode = node as unknown as {
      value?: MediaLike | number | string;
      fields?: { alt?: string };
    };
    const media = uploadNode.value;
    if (!media || typeof media === "number" || typeof media === "string") {
      return "";
    }

    const alt = escapeAttr(uploadNode.fields?.alt || media.alt || "");
    const url = escapeAttr(media.url ?? "");
    const width = media.width ?? "";
    const height = media.height ?? "";
    const srcSet = getMediaSrcSet(media);

    return `<img
      class="payload-richtext-image"
      alt="${alt}"
      src="${url}"
      width="${escapeAttr(String(width))}"
      height="${escapeAttr(String(height))}"
      loading="lazy"
      ${srcSet ? `srcset="${escapeAttr(srcSet)}" sizes="${escapeAttr(RESPONSIVE_SIZES_ATTR)}"` : ""}
    />`;
  },
};

const codeBlockConverter: HTMLConverters = {
  blocks: {
    Code: ({ node }) => {
      const fields = (node as unknown as { fields?: { code?: string; language?: string } }).fields;
      const code = escapeAttr(fields?.code ?? "");
      const lang = escapeAttr(fields?.language ?? "plaintext");
      return `<pre class="payload-richtext-code"><code class="language-${lang}">${code}</code></pre>`;
    },
  },
};

const CARD_ITEM_RE = /^<p[^>]*>\s*<a\s([^>]*)>([\s\S]*?)<\/a>\s*(?:[-–—]\s*)?([\s\S]*?)<\/p>/;

function renderDrugCards(html: string): string {
  const headingRe = /<h2[^>]*>\s*Карточки препаратов\s*<\/h2>/;
  const match = headingRe.exec(html);
  if (!match) return html;

  const start = match.index + match[0].length;
  let rest = html.slice(start);
  const cards: string[] = [];
  let item = CARD_ITEM_RE.exec(rest);
  while (item) {
    const [full, attrs, title, desc] = item;
    cards.push(
      `<a ${attrs} class="drug-card block bg-white p-4 rounded-lg shadow-sm hover:shadow-md transition-shadow no-underline hover:no-underline">` +
        `<span class="block font-bold text-xl text-[#2C3E50]">${title}</span>` +
        (desc.trim() ? `<span class="block mt-2 text-base text-gray-500">${desc.trim()}</span>` : "") +
        `</a>`,
    );
    rest = rest.slice(full.length).replace(/^\s+/, "");
    item = CARD_ITEM_RE.exec(rest);
  }
  if (cards.length === 0) return html;

  return (
    html.slice(0, start) +
    `<div class="grid grid-cols-1 md:grid-cols-2 gap-4 my-6">${cards.join("")}</div>` +
    rest
  );
}

function renderSectionCards(html: string): string {
  const parts = html.split(/(?=<h2[\s>])/);
  if (parts.length < 2) return html;
  const [intro, ...sections] = parts;
  return (
    intro +
    sections.map((section) => `<section class="ref-card">${section}</section>`).join("")
  );
}

export function RichText({
  data,
  className = "payload-richtext",
  variant,
}: {
  data: SerializedEditorState | null | undefined;
  className?: string;
  variant?: "cards";
}) {
  if (!data) return null;

  let html = "";
  try {
    html = convertLexicalToHTML({
      data,
      converters: {
        ...defaultHTMLConverters,
        ...responsiveUploadConverter,
        ...codeBlockConverter,
      },
      disableContainer: true,
    });
  } catch (error) {
    console.warn("[RichText] Не удалось преобразовать richText в HTML", error);
    return null;
  }

  if (!html) return null;

  html = renderDrugCards(html);
  if (variant === "cards") html = renderSectionCards(html);

  return (
    <>
      <div
        className={variant === "cards" ? `${className} payload-richtext--cards` : className}
        dangerouslySetInnerHTML={{ __html: html }}
      />
      {html.includes("language-mermaid") && <MermaidEnhancer />}
    </>
  );
}
