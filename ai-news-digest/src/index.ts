import fs from "node:fs/promises";
import path from "node:path";
import dayjs from "dayjs";
import { fetchAllArticles } from "./rss.js";
import { renderMarkdown } from "./markdown.js";

async function main() {
  console.log("🤖 正在抓取 AI 新闻...");

  const articles = await fetchAllArticles();

  // Sort by pubDate descending
  articles.sort((a, b) => b.pubDate.getTime() - a.pubDate.getTime());

  const md = renderMarkdown(articles);

  const dateStr = dayjs().format("YYYY-MM-DD");
  const dir = path.join(process.cwd(), "output");
  await fs.mkdir(dir, { recursive: true });
  const file = path.join(dir, `ai-news-${dateStr}.md`);
  await fs.writeFile(file, md, "utf-8");

  console.log(`✅ 完成！收录 ${articles.length} 篇，已保存到 ${file}`);
}

main().catch((err) => {
  console.error("❌ 失败:", err);
  process.exit(1);
});
