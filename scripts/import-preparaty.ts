/**
 * Импорт 8 статей Справочника (раздел /medikamentoznyj-abort/) из
 * content/*.md в коллекцию Payload `pages` через Local API.
 *
 * Запись создаётся со slug "medikamentoznyj-abort/<slug>" и отдаётся
 * маршрутом src/app/(site)/medikamentoznyj-abort/[slug]/page.tsx.
 *
 * Запуск на сервере (внутри контейнера, сеть feminformcom_default):
 *   docker run --rm --network feminformcom_default -v /var/www/feminform.com:/app \
 *     -w /app --env-file .env node:20-alpine sh -c \
 *     "npx tsx scripts/import-preparaty.ts"
 *
 * Проверка без БД (пишет JSON в output/import-preparaty и проверяет схему
 * перелинковки):
 *   npx tsx scripts/import-preparaty.ts --dry-run
 *
 * Скрипт идемпотентен: существующая запись с тем же slug обновляется.
 * Текст статей не меняется: markdown только раскладывается по узлам Lexical,
 * а ссылки расставляются обёрткой уже существующих слов (см. LINK_RULES).
 */

import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";

const SECTION = "medikamentoznyj-abort";
const CONTENT_DIR = path.resolve(process.cwd(), "content");

/** md-файл -> slug страницы (URL: /medikamentoznyj-abort/<slug>/) */
const FILES: Record<string, string> = {
  preparaty: "preparaty",
  cytotek: "saytotek",
  ginestril: "ginestril",
  "mifepriston-i-mizoprostol": "mifepriston-i-mizoprostol",
  mirolut: "mirolut",
  miropriston: "miropriston",
  "po-receptu-ili-net": "po-receptu-ili-net",
  vneplaniya: "vneplaniya",
};

const url = (slug: string) => `/${SECTION}/${slug}/`;
const HUB = "preparaty";

/** Схема перелинковки: какие страницы справочника разрешено линковать из статьи */
const ALLOWED: Record<string, string[]> = {
  preparaty: ["saytotek", "mirolut", "ginestril", "mifepriston-i-mizoprostol", "miropriston", "vneplaniya", "po-receptu-ili-net"],
  saytotek: [HUB, "miropriston", "mifepriston-i-mizoprostol"],
  mirolut: [HUB, "miropriston", "mifepriston-i-mizoprostol"],
  ginestril: [HUB, "miropriston", "mifepriston-i-mizoprostol"],
  miropriston: [HUB, "mirolut", "mifepriston-i-mizoprostol"],
  "mifepriston-i-mizoprostol": [HUB, "miropriston", "mirolut", "saytotek", "ginestril"],
  vneplaniya: [HUB],
  "po-receptu-ili-net": [HUB],
};

/**
 * Контекстные ссылки. ctx - фрагмент исходного текста (встречается один раз
 * в нужном абзаце), anchor - слова внутри него, которые становятся ссылкой.
 * Новых слов не добавляется.
 */
const LINK_RULES: Record<string, { ctx: string; anchor: string; to: string }[]> = {
  saytotek: [
    { ctx: "найти таблетку для прерывания беременности", anchor: "таблетку для прерывания беременности", to: HUB },
    { ctx: "**Миропристон** - это мифепристон, 200 мг.", anchor: "**Миропристон**", to: "miropriston" },
    { ctx: "по протоколу с мифепристоном и мизопростолом", anchor: "мифепристоном и мизопростолом", to: "mifepriston-i-mizoprostol" },
  ],
  mirolut: [
    { ctx: "«Препараты для медикаментозного аборта»", anchor: "Препараты для медикаментозного аборта", to: HUB },
    { ctx: "выпускается как Миропристон, Мифепрекс", anchor: "Миропристон", to: "miropriston" },
    { ctx: "Применение мифепристона и мизопростола при продолжающейся", anchor: "мифепристона и мизопростола", to: "mifepriston-i-mizoprostol" },
  ],
  ginestril: [
    { ctx: "склеивают все торговые марки мифепристона", anchor: "торговые марки мифепристона", to: HUB },
    { ctx: "на странице Миропристон.", anchor: "Миропристон", to: "miropriston" },
    { ctx: "на странице мифепристон и мизопростол.", anchor: "мифепристон и мизопростол", to: "mifepriston-i-mizoprostol" },
  ],
  miropriston: [
    { ctx: "Отзывы на препараты для прерывания", anchor: "препараты для прерывания", to: HUB },
    { ctx: "Миролют и Сайтотек - мизопростол", anchor: "Миролют", to: "mirolut" },
    { ctx: "Мифепристон и мизопростол - не одно и то же", anchor: "Мифепристон и мизопростол", to: "mifepriston-i-mizoprostol" },
  ],
  "mifepriston-i-mizoprostol": [
    { ctx: "под другим торговым названием", anchor: "торговым названием", to: HUB },
  ],
  vneplaniya: [{ ctx: "с препаратами для аборта", anchor: "препаратами для аборта", to: HUB }],
  "po-receptu-ili-net": [
    { ctx: "Разница с препаратами для прерывания", anchor: "препаратами для прерывания", to: HUB },
  ],
};

/** Абсолютные и устаревшие ссылки -> локальные /medikamentoznyj-abort/... */
function normalizeHref(href: string): string {
  const m = href.match(/^(?:https?:\/\/preparaty|\/preparaty)(?:\/([^/?#]*))?\/?$/);
  if (!m) return href;
  return url(m[1] || HUB);
}

// ---------------------------------------------------------------------------
// Markdown -> Lexical
// ---------------------------------------------------------------------------

type LNode = Record<string, unknown>;

const FORMAT = { bold: 1, italic: 2, code: 16 };

function textNode(text: string, format: number): LNode {
  return { type: "text", version: 1, text, format, detail: 0, mode: "normal", style: "" };
}

function elementBase() {
  return { version: 1, direction: "ltr", format: "", indent: 0 };
}

const INLINE_RE = new RegExp(
  [
    String.raw`\[([^\]]+)\]\(([^)\s]+)\)`, // 1,2 link
    String.raw`\*\*(.+?)\*\*`, // 3 bold
    "`([^`]+)`", // 4 code
    String.raw`(?<![*\w])\*([^*\s][^*]*?)\*(?![*\w])`, // 5 italic
  ].join("|"),
  "u"
);

function inline(src: string, format = 0, dropLinks = new Set<string>()): LNode[] {
  if (/<br\s*\/?>/i.test(src)) {
    return src
      .split(/<br\s*\/?>/i)
      .flatMap((part, idx) => [
        ...(idx ? [{ type: "linebreak", version: 1 } as LNode] : []),
        ...(part ? inline(part, format, dropLinks) : []),
      ]);
  }
  const out: LNode[] = [];
  let rest = src;
  while (rest) {
    const m = INLINE_RE.exec(rest);
    if (!m) {
      out.push(textNode(rest, format));
      break;
    }
    if (m.index > 0) out.push(textNode(rest.slice(0, m.index), format));
    if (m[1] !== undefined) {
      const href = normalizeHref(m[2]);
      const children = inline(m[1], format, dropLinks);
      if (dropLinks.has(href)) out.push(...children);
      else
        out.push({
          type: "link",
          ...elementBase(),
          version: 3,
          fields: { linkType: "custom", newTab: false, url: href },
          children,
        });
    } else if (m[3] !== undefined) out.push(...inline(m[3], format | FORMAT.bold, dropLinks));
    else if (m[4] !== undefined) out.push(textNode(m[4], format | FORMAT.code));
    else out.push(...inline(m[5], format | FORMAT.italic, dropLinks));
    rest = rest.slice(m.index + m[0].length);
  }
  return out;
}

function paragraph(children: LNode[]): LNode {
  return { type: "paragraph", ...elementBase(), textFormat: 0, textStyle: "", children };
}

function splitRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split(/(?<!\\)\|/)
    .map((c) => c.trim().replace(/\\\|/g, "|"));
}

function table(rows: string[][], dropLinks: Set<string>): LNode {
  return {
    type: "table",
    ...elementBase(),
    children: rows.map((cells, r) => ({
      type: "tablerow",
      ...elementBase(),
      children: cells.map((cell) => ({
        type: "tablecell",
        ...elementBase(),
        headerState: r === 0 ? 1 : 0,
        colSpan: 1,
        rowSpan: 1,
        backgroundColor: null,
        children: [paragraph(inline(cell, 0, dropLinks))],
      })),
    })),
  };
}

function list(items: string[], ordered: boolean, dropLinks: Set<string>): LNode {
  return {
    type: "list",
    ...elementBase(),
    listType: ordered ? "number" : "bullet",
    start: 1,
    tag: ordered ? "ol" : "ul",
    children: items.map((t, i) => ({
      type: "listitem",
      ...elementBase(),
      value: i + 1,
      children: inline(t, 0, dropLinks),
    })),
  };
}

function markdownToLexical(md: string, dropLinks: Set<string>): LNode {
  const lines = md.split("\n");
  const children: LNode[] = [];
  let i = 0;
  const isBlockStart = (l: string) =>
    /^(#{1,6}\s|>|\||```|~~~|---\s*$|[-*]\s|\d+\.\s)/.test(l);

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }

    const fence = line.match(/^(```|~~~)(\S*)/);
    if (fence) {
      const code: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith(fence[1])) code.push(lines[i++]);
      i++;
      children.push({
        type: "block",
        version: 2,
        format: "",
        fields: {
          id: randomBytes(12).toString("hex"),
          blockName: "",
          blockType: "Code",
          language: fence[2] === "mermaid" ? "mermaid" : "plaintext",
          code: code.join("\n"),
        },
      });
      continue;
    }

    const h = line.match(/^(#{1,3})\s+(.*)$/);
    if (h) {
      children.push({ type: "heading", ...elementBase(), tag: `h${h[1].length}`, children: inline(h[2], 0, dropLinks) });
      i++;
      continue;
    }

    if (/^---\s*$/.test(line)) {
      children.push({ type: "horizontalrule", version: 1 });
      i++;
      continue;
    }

    if (line.startsWith("|")) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].startsWith("|")) {
        if (!/^\|[\s:|-]+\|?\s*$/.test(lines[i])) rows.push(splitRow(lines[i]));
        i++;
      }
      children.push(table(rows, dropLinks));
      continue;
    }

    if (line.startsWith(">")) {
      const nodes: LNode[] = [];
      let pending: string[] = [];
      const flush = () => {
        if (!pending.length) return;
        if (nodes.length) nodes.push({ type: "linebreak", version: 1 }, { type: "linebreak", version: 1 });
        nodes.push(...inline(pending.join(" "), 0, dropLinks));
        pending = [];
      };
      while (i < lines.length && lines[i].startsWith(">")) {
        const body = lines[i].replace(/^>\s?/, "");
        if (body.trim()) pending.push(body.trim());
        else flush();
        i++;
      }
      flush();
      children.push({ type: "quote", ...elementBase(), children: nodes });
      continue;
    }

    const ul = /^[-*]\s+/;
    const ol = /^\d+\.\s+/;
    if (ul.test(line) || ol.test(line)) {
      const ordered = ol.test(line);
      const re = ordered ? ol : ul;
      const items: string[] = [];
      while (i < lines.length && lines[i].trim() && (re.test(lines[i]) || /^\s+\S/.test(lines[i]))) {
        if (re.test(lines[i])) items.push(lines[i].replace(re, "").trim());
        else items[items.length - 1] += " " + lines[i].trim();
        i++;
      }
      children.push(list(items, ordered, dropLinks));
      continue;
    }

    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !(para.length && isBlockStart(lines[i]))) {
      para.push(lines[i].trim());
      i++;
    }
    children.push(paragraph(inline(para.join(" "), 0, dropLinks)));
  }

  return { root: { type: "root", ...elementBase(), children } };
}

// ---------------------------------------------------------------------------
// Подготовка документов
// ---------------------------------------------------------------------------

interface PageDocData {
  title: string;
  slug: string;
  metaTitle: string;
  metaDescription: string;
  content: LNode;
}

function collectLinks(node: unknown, acc: string[] = []): string[] {
  if (Array.isArray(node)) node.forEach((n) => collectLinks(n, acc));
  else if (node && typeof node === "object") {
    const n = node as LNode;
    if (n.type === "link") acc.push((n.fields as { url: string }).url);
    Object.values(n).forEach((v) => collectLinks(v, acc));
  }
  return acc;
}

function buildDoc(file: string, slug: string): PageDocData {
  let md = fs.readFileSync(path.join(CONTENT_DIR, `${file}.md`), "utf8").replace(/\r\n?/g, "\n");

  const meta = (name: string) => md.match(new RegExp(`^\\*\\*${name}[^*]*\\*\\*\\s*(.+)$`, "m"))?.[1].trim() ?? "";
  const metaTitle = meta("Title");
  const metaDescription = meta("Description");
  md = md.replace(/^\*\*(?:Title|Description|URL)[^*]*\*\*.*$/gm, "");

  const h1 = md.match(/^#\s+(.+)$/m);
  if (!h1) throw new Error(`${file}: нет заголовка H1`);
  const title = h1[1].trim();
  md = md.replace(/^#\s+.+$/m, "").replace(/^\s*(?:---\s*\n\s*)?/, "");

  const allowed = new Set((ALLOWED[slug] ?? []).map(url));
  for (const rule of LINK_RULES[slug] ?? []) {
    if (!md.includes(rule.ctx)) throw new Error(`${file}: не найден фрагмент «${rule.ctx}»`);
    if (!rule.ctx.includes(rule.anchor)) throw new Error(`${file}: anchor вне ctx «${rule.ctx}»`);
    md = md.replace(rule.ctx, rule.ctx.replace(rule.anchor, `[${rule.anchor}](${url(rule.to)})`));
  }

  // Ссылки на страницы Справочника вне схемы снимаем (текст остаётся)
  const dropLinks = new Set(Object.values(FILES).map(url).filter((u) => !allowed.has(u)));
  const content = markdownToLexical(md, dropLinks);

  return { title, slug: `${SECTION}/${slug}`, metaTitle, metaDescription, content };
}

function verify(docs: Record<string, PageDocData>) {
  let ok = true;
  for (const [slug, expected] of Object.entries(ALLOWED)) {
    const links = new Set(collectLinks(docs[slug].content).filter((l) => l.startsWith(`/${SECTION}/`)));
    const want = new Set(expected.map(url));
    const missing = [...want].filter((l) => !links.has(l));
    const extra = [...links].filter((l) => !want.has(l));
    if (missing.length || extra.length) ok = false;
    console.log(`${slug}: ${links.size} ссылок${missing.length ? ` | НЕТ: ${missing.join(", ")}` : ""}${extra.length ? ` | ЛИШНИЕ: ${extra.join(", ")}` : ""}`);
  }
  if (!ok) throw new Error("Схема перелинковки не выполнена");
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");

  const docs: Record<string, PageDocData> = {};
  for (const [file, slug] of Object.entries(FILES)) docs[slug] = buildDoc(file, slug);
  verify(docs);

  if (dryRun) {
    const outDir = path.resolve(process.cwd(), "output", "import-preparaty");
    fs.mkdirSync(outDir, { recursive: true });
    for (const [slug, d] of Object.entries(docs)) fs.writeFileSync(path.join(outDir, `${slug}.json`), JSON.stringify(d, null, 1));
    console.log(`Dry-run: JSON записан в ${outDir}`);
    return;
  }

  // Только Local API: без push/миграций схемы БД
  process.env.PAYLOAD_NO_PUSH = "1";
  const { getPayload } = await import("payload");
  const { default: config } = await import("../src/payload.config");
  const payload = await getPayload({ config });

  for (const d of Object.values(docs)) {
    const existing = await payload.find({
      collection: "pages",
      where: { slug: { equals: d.slug } },
      limit: 1,
      depth: 0,
    });
    const data = {
      title: d.title,
      slug: d.slug,
      metaTitle: d.metaTitle,
      metaDescription: d.metaDescription,
      content: d.content,
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const anyData = data as any;
    if (existing.docs[0]) {
      await payload.update({ collection: "pages", id: existing.docs[0].id, data: anyData });
      console.log(`обновлено: /${d.slug}/`);
    } else {
      await payload.create({ collection: "pages", data: anyData });
      console.log(`создано:   /${d.slug}/`);
    }
  }
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
