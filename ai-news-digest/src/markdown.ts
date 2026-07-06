import dayjs from "dayjs";
import type { Article } from "./article.js";

export function renderMarkdown(articles: Article[]): string {
  const now = dayjs();
  const dateStr = now.format("YYYY-MM-DD");
  const sources = new Set(articles.map((a) => a.source));

  const lines: string[] = [
    `# AI 新闻日报 — ${dateStr}`,
    "",
    `> 共收录 **${articles.length}** 篇，来自 **${sources.size}** 个源`,
    "",
    "---",
    "",
    "| 来源 | 标题 | 摘要 | 时间 |",
    "|------|------|------|------|",
  ];

  for (const a of articles) {
    const time = dayjs(a.pubDate).format("MM-DD HH:mm");
    const titleLink = `[${escape(a.title)}](${a.link})`;
    const summary = a.summary ? escape(a.summary) : "—";
    const source = escape(a.source);
    lines.push(`| ${source} | ${titleLink} | ${summary} | ${time} |`);
  }

  lines.push("");
  lines.push(`---`);
  lines.push("");
  lines.push(`*生成时间：${now.format("YYYY-MM-DD HH:mm:ss")} CST*`);
  lines.push("");

  return lines.join("\n");
}

function escape(text: string): string {
  return text.replace(/\|/g, "\\|");
}
