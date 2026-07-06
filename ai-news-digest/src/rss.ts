import { XMLParser } from "fast-xml-parser";
import dayjs from "dayjs";
import type { Article } from "./article.js";
import { makeSummary } from "./article.js";

const parser = new XMLParser({ ignoreAttributes: false });

interface FeedSource {
  name: string;
  url: string;
}

const FEED_SOURCES: FeedSource[] = [
  {
    name: "TechCrunch AI",
    url: "https://techcrunch.com/feed/",
  },
  {
    name: "The Verge AI",
    url: "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml",
  },
];

const WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours

async function fetchRSSFeed(source: FeedSource): Promise<Article[]> {
  const res = await fetch(source.url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36",
      "Accept": "application/xml, text/xml, */*",
    },
  });
  if (!res.ok) {
    console.warn(`⚠️  ${source.name}: HTTP ${res.status}`);
    return [];
  }
  const xml = await res.text();
  let parsed: Record<string, unknown>;
  try {
    parsed = parser.parse(xml);
  } catch {
    console.warn(`⚠️  ${source.name}: XML parse failed`);
    return [];
  }

  // RSS root -> channel -> item[], or Atom root -> feed -> entry[]
  const items = parsed.rss?.channel?.item ?? parsed.feed?.entry ?? [];
  if (!Array.isArray(items)) return [];

  const now = dayjs();

  return items.map((item: Record<string, unknown>): Article | null => {
    const title = String(item.title ?? "");
    const link =
      typeof item.link === "string"
        ? item.link
        : String(item["atom:link"]?.$?.href ?? item.link?.$?.href ?? "");
    const rawDate =
      String(item.pubDate ?? item.published ?? item["dc:date"] ?? "");
    const description = String(item.description ?? item.summary ?? "");

    const pubDate = dayjs(rawDate);
    if (!pubDate.isValid()) return null;
    if (now.diff(pubDate, "millisecond") > WINDOW_MS) return null;

    return {
      title,
      link,
      pubDate: pubDate.toDate(),
      source: source.name,
      description,
      summary: makeSummary(description),
    };
  }).filter((a): a is Article => a !== null);
}

// Keywords for filtering HN stories — ordered by specificity
const AI_KEYWORDS = [
  "artificial intelligence", "machine learning", "deep learning",
  "large language model", "generative ai", "foundation model",
  "llm", "gpt", "gemini", "claude", "copilot",
  "openai", "anthropic", "meta ai", "google deepmind",
  "computer vision", "natural language processing", "reinforcement learning",
  "agentic", "multimodal", "prompt engineering", "embedding",
];

// Check if title is genuinely about AI (not a false positive)
function isAITitle(title: string): boolean {
  const lower = title.toLowerCase();
  // Must match at least one keyword
  const hasKeyword = AI_KEYWORDS.some((kw) => lower.includes(kw));
  if (!hasKeyword) return false;
  // Exclude obvious non-AI false positives
  const exclude = [
    "show hn", "ask hn", "work at", "job ", "hiring",
    "self-propelled chainsaw", "firework", "railway timetable",
    "dmarc", "dnssec", "terminal", "alzheimer",
  ];
  return !exclude.some((ex) => lower.includes(ex));
}

// Fetch AI/ML stories from Hacker News via the public API
async function fetchHNStories(): Promise<Article[]> {
  const res = await fetch("https://hacker-news.firebaseio.com/v0/topstories.json");
  if (!res.ok) {
    console.warn("⚠️  Hacker News: failed to fetch top stories");
    return [];
  }
  const ids: number[] = await res.json();

  const now = dayjs();
  const articles: Article[] = [];

  // Fetch first 300 items concurrently (top stories rotate quickly)
  const batch = ids.slice(0, 300);
  const items = (await Promise.all(
    batch.map((id) =>
      fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`)
        .then((r) => r.json())
        .catch(() => null)
    )
  )).filter(Boolean) as Record<string, unknown>[];

  for (const item of items) {
    const title = String(item.title ?? "");
    if (!isAITitle(title)) continue;
    if (!item.url) continue;

    const pubDate = dayjs((item.time as number) * 1000);
    if (!pubDate.isValid()) continue;
    if (now.diff(pubDate, "millisecond") > WINDOW_MS) continue;

    articles.push({
      title,
      link: String(item.url),
      pubDate: pubDate.toDate(),
      source: "Hacker News",
      description: "",
      summary: "",
    });
  }

  return articles;
}

export async function fetchAllArticles(): Promise<Article[]> {
  const feedResults = await Promise.all(FEED_SOURCES.map(fetchRSSFeed));
  const hnArticles = await fetchHNStories();

  const all = [...feedResults.flat(), ...hnArticles];

  // Deduplicate by link
  const seen = new Set<string>();
  return all.filter((a) => {
    if (seen.has(a.link)) return false;
    seen.add(a.link);
    return true;
  });
}
