import MarkdownIt from "markdown-it";
import texmath from "markdown-it-texmath";
import katex from "katex";

const markdown = new MarkdownIt({ html: false, breaks: false, linkify: true });
markdown.use(texmath, {
  engine: katex,
  delimiters: "dollars",
  katexOptions: { throwOnError: false, strict: "ignore" },
});

// Only style the rendered paragraphs. Rewrite exercises use the original tokens.
markdown.renderer.rules.paragraph_open = (
  tokens,
  index,
  options,
  _env,
  renderer,
) => {
  const block = tokens[index];
  const content = tokens[index + 1]?.content ?? "";
  if (block.level === 0) {
    const lead = content.replace(/^\*\*/, "");
    if (
      /^(Теорема|Тезис|Лемма|Следствие|Предложение|Корректность|Полнота|Адекватность)/.test(
        lead,
      )
    )
      block.attrJoin("class", "statement");
    else if (
      /^(Доказательство|Докажем|Допустим|Предположим|Почему|От проверки|От списков)/.test(
        lead,
      )
    )
      block.attrJoin("class", "argument");
    else if (
      /^(Пример|Например|Ещё две задачи|Особые значения|Выбор по условию|Как записать|Как перейти)/.test(
        lead,
      )
    )
      block.attrJoin("class", "illustration");
    else if (content.startsWith("**")) block.attrJoin("class", "definition");
  }
  return renderer.renderToken(tokens, index, options);
};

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
