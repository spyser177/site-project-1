"use client";

import { useEffect } from "react";

export function MermaidEnhancer() {
  useEffect(() => {
    const blocks = Array.from(
      document.querySelectorAll<HTMLElement>(".payload-richtext pre > code.language-mermaid"),
    );
    if (blocks.length === 0) return;

    let cancelled = false;

    (async () => {
      const { default: mermaid } = await import("mermaid");
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: "strict",
        theme: "neutral",
        fontFamily: "inherit",
      });

      for (const [index, code] of blocks.entries()) {
        if (cancelled) return;
        const pre = code.parentElement;
        if (!pre || pre.dataset.mermaidRendered) continue;
        try {
          const { svg } = await mermaid.render(`mermaid-${Date.now()}-${index}`, code.textContent ?? "");
          if (cancelled) return;
          const wrapper = document.createElement("div");
          wrapper.className = "payload-richtext-mermaid";
          wrapper.innerHTML = svg;
          pre.replaceWith(wrapper);
        } catch (error) {
          console.warn("[Mermaid] Не удалось отрисовать диаграмму", error);
          pre.dataset.mermaidRendered = "error";
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
