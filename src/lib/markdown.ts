import MarkdownIt from "markdown-it";
import texmath from "markdown-it-texmath";
import katex from "katex";

const markdown = new MarkdownIt({ html: false, breaks: false, linkify: true });
markdown.use(texmath, {
  engine: katex,
  delimiters: "dollars",
  katexOptions: { throwOnError: false, strict: "ignore" },
});

export const renderMarkdown = (text: string) => markdown.render(text);
export const renderInline = (text: string) => markdown.renderInline(text);
export const parseMarkdown = (text: string) => markdown.parse(text, {});
export const renderMath = (formula: string, displayMode = false) =>
  katex.renderToString(formula, {
    displayMode,
    throwOnError: false,
    strict: "ignore",
    trust: false,
  });
export function canonicalMath(formula: string): string | null {
  try {
    return katex
      .renderToString(formula, {
        output: "mathml",
        strict: "ignore",
        throwOnError: true,
        trust: false,
      })
      .replace(/<annotation\b[^>]*>[\s\S]*?<\/annotation>/g, "");
  } catch {
    return null;
  }
}
