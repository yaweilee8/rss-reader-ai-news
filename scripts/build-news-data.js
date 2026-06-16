const fs = require("fs");
const path = require("path");

const feeds = [
  {
    id: "openai",
    name: "OpenAI News",
    url: "https://openai.com/news/rss.xml",
    type: "official",
    defaultCategory: "大模型"
  },
  {
    id: "mit-tr",
    name: "MIT Tech Review AI",
    url: "https://www.technologyreview.com/topic/artificial-intelligence/feed/",
    type: "media",
    defaultCategory: "研究论文"
  },
  {
    id: "deepmind",
    name: "Google DeepMind",
    url: "https://deepmind.google/blog/rss.xml",
    type: "official",
    defaultCategory: "研究论文"
  },
  {
    id: "techcrunch",
    name: "TechCrunch AI",
    url: "https://techcrunch.com/category/artificial-intelligence/feed/",
    type: "media",
    defaultCategory: "AI 产品"
  },
  {
    id: "wired-ai",
    name: "WIRED AI",
    url: "https://www.wired.com/feed/tag/ai/latest/rss",
    type: "media",
    defaultCategory: "AI 产品"
  },
  {
    id: "venturebeat",
    name: "VentureBeat AI",
    url: "https://venturebeat.com/category/ai/feed/",
    type: "media",
    defaultCategory: "AI 产品"
  }
];

const rules = [
  ["芯片/算力", ["chip", "gpu", "tpu", "nvidia", "inference", "training", "datacenter", "compute", "semiconductor"]],
  ["融资并购", ["funding", "raises", "raised", "acquisition", "acquires", "merger", "valuation", "ipo", "investment"]],
  ["政策监管", ["policy", "regulation", "regulator", "safety", "copyright", "lawsuit", "antitrust", "privacy", "compliance"]],
  ["开源项目", ["open source", "github", "apache", "mit license", "weights", "model release", "open-weight"]],
  ["研究论文", ["paper", "research", "benchmark", "arxiv", "evaluation", "dataset", "study"]],
  ["大模型", ["model", "llm", "gpt", "claude", "gemini", "llama", "reasoning", "multimodal", "foundation model"]],
  ["AI 产品", ["app", "assistant", "agent", "workspace", "copilot", "search", "browser", "enterprise", "product"]]
];

function decodeEntities(value) {
  return (value || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)));
}

function stripHtml(value) {
  return decodeEntities(value)
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tagText(node, names) {
  for (const name of names) {
    const escaped = name.replace(":", "\\:");
    const match = node.match(new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, "i"));
    if (match) return decodeEntities(match[1]).trim();
  }
  return "";
}

function linkFrom(node) {
  const href = node.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*>/i);
  if (href) return decodeEntities(href[1]).trim();
  return tagText(node, ["link"]);
}

function parseFeed(xmlText) {
  const itemNodes = xmlText.match(/<item\b[\s\S]*?<\/item>/gi) || [];
  const entryNodes = xmlText.match(/<entry\b[\s\S]*?<\/entry>/gi) || [];
  return (itemNodes.length ? itemNodes : entryNodes).slice(0, 30).map((node) => ({
    title: stripHtml(tagText(node, ["title"])) || "未命名新闻",
    link: linkFrom(node),
    date: tagText(node, ["pubDate", "updated", "published", "dc:date"]),
    description: stripHtml(tagText(node, ["description", "summary", "content", "content:encoded"]))
  }));
}

function normalizeLink(value) {
  try {
    const url = new URL(value);
    url.hash = "";
    ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid"].forEach((key) => url.searchParams.delete(key));
    return url.toString().replace(/\/$/, "");
  } catch (error) {
    return (value || "").trim().toLowerCase();
  }
}

function normalizeTitle(value) {
  return (value || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function categoryFor(item, fallback) {
  const text = `${item.title} ${item.description}`.toLowerCase();
  const match = rules.find(([, words]) => words.some((word) => text.includes(word)));
  return match?.[0] || fallback || "其他";
}

function summaryFor(item, source, category) {
  if (!item.description) {
    return `来自 ${source}，归类为 ${category}。RSS 未提供摘要，建议打开原文核对详情。`;
  }
  const limit = /[\u4e00-\u9fff]/.test(item.description) ? 160 : 300;
  return item.description.length > limit ? `${item.description.slice(0, limit).trim()}...` : item.description;
}

function normalizeItem(item, feed) {
  const publishedAt = new Date(item.date);
  if (!item.title || !item.link || Number.isNaN(publishedAt.getTime())) return null;

  const category = categoryFor(item, feed.defaultCategory);
  return {
    id: normalizeLink(item.link) || normalizeTitle(item.title),
    title: item.title,
    link: item.link,
    source: feed.name,
    feedId: feed.id,
    sourceType: feed.type,
    publishedAt: publishedAt.toISOString(),
    category,
    summary: summaryFor(item, feed.name, category),
    linkKey: normalizeLink(item.link),
    titleKey: normalizeTitle(item.title)
  };
}

function better(current, next) {
  if (next.sourceType === "official" && current.sourceType !== "official") return next;
  if (next.summary.length > current.summary.length) return next;
  return new Date(next.publishedAt) > new Date(current.publishedAt) ? next : current;
}

function dedupe(items) {
  const links = new Map();
  items.forEach((item) => {
    const key = item.linkKey || item.titleKey;
    const current = links.get(key);
    links.set(key, current ? better(current, item) : item);
  });

  const titles = new Map();
  Array.from(links.values()).forEach((item) => {
    const key = item.titleKey || item.linkKey;
    const current = titles.get(key);
    titles.set(key, current ? better(current, item) : item);
  });

  return Array.from(titles.values())
    .map(({ linkKey, titleKey, sourceType, ...item }) => item)
    .sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));
}

async function fetchFeed(feed) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(feed.url, {
      signal: controller.signal,
      headers: {
        "user-agent": "SignalDeskAI/1.0 (+https://github.com/yaweilee8/rss-reader-ai-news)",
        accept: "application/rss+xml, application/atom+xml, application/xml, text/xml"
      }
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.text();
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  const generatedAt = new Date();
  const start = new Date(generatedAt.getTime() - 7 * 24 * 60 * 60 * 1000);
  const items = [];
  const feedStatus = [];

  await Promise.all(feeds.map(async (feed) => {
    try {
      const text = await fetchFeed(feed);
      const parsed = parseFeed(text)
        .map((item) => normalizeItem(item, feed))
        .filter(Boolean)
        .filter((item) => {
          const time = new Date(item.publishedAt).getTime();
          return time >= start.getTime() && time <= generatedAt.getTime();
        });
      items.push(...parsed);
      feedStatus.push({ id: feed.id, name: feed.name, ok: true, count: parsed.length });
    } catch (error) {
      feedStatus.push({ id: feed.id, name: feed.name, ok: false, count: 0, error: error.message });
    }
  }));

  const output = {
    generatedAt: generatedAt.toISOString(),
    range: {
      start: start.toISOString(),
      end: generatedAt.toISOString()
    },
    feeds: feedStatus.sort((a, b) => feeds.findIndex((feed) => feed.id === a.id) - feeds.findIndex((feed) => feed.id === b.id)),
    items: dedupe(items)
  };

  const dataDir = path.resolve(__dirname, "..", "data");
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(path.join(dataDir, "news.json"), `${JSON.stringify(output, null, 2)}\n`);
  console.log(`Wrote ${output.items.length} articles from ${output.feeds.filter((feed) => feed.ok).length}/${feeds.length} sources.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
