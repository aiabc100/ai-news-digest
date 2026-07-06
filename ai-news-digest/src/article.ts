export interface Article {
  title: string;
  link: string;
  pubDate: Date;
  source: string;
  description: string;
  summary: string;
}

// Cut a ~100-char summary from raw description (strip HTML tags first)
export function makeSummary(raw: string): string {
  const text = raw.replace(/<[^>]+>/g, "").trim();
  if (text.length <= 100) return text;
  // Try to cut at a sentence boundary near position 100
  const cut = text.slice(0, 100).search(/[.!?。！？]/);
  if (cut > 60) return text.slice(0, cut + 1);
  return text.slice(0, 97) + "...";
}
