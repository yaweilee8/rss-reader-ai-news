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

const categories = [
  "全部",
  "大模型",
  "AI 产品",
  "芯片/算力",
  "融资并购",
  "政策监管",
  "开源项目",
  "研究论文",
  "其他"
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

const state = {
  activeCategory: "全部",
  loading: false,
  loadedAt: null,
  items: [],
  feedStatus: feeds.map((feed) => ({ id: feed.id, name: feed.name, ok: null, count: 0 }))
};

const el = {
  refreshButton: document.getElementById("refreshButton"),
  clearButton: document.getElementById("clearButton"),
  rangeText: document.getElementById("rangeText"),
  articleCount: document.getElementById("articleCount"),
  sourceCount: document.getElementById("sourceCount"),
  healthCount: document.getElementById("healthCount"),
  topicTabs: document.getElementById("topicTabs"),
  statusLine: document.getElementById("statusLine"),
  leadPanel: document.getElementById("leadPanel"),
  newsList: document.getElementById("newsList"),
  sourceHealth: document.getElementById("sourceHealth"),
  categoryMix: document.getElementById("categoryMix")
};

function range() {
  const end = new Date();
  const start = new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000);
  return { start, end };
}

function dateOnly(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "无日期";
  return date.toLocaleDateString("zh-CN", { month: "2-digit", day: "2-digit" });
}

function dateTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "无日期";
  return date.toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function stripHtml(value) {
  if (!value) return "";
  const doc = new DOMParser().parseFromString(value, "text/html");
  return (doc.body.textContent || "").replace(/\s+/g, " ").trim();
}

function linkFrom(node) {
  const links = Array.from(node.querySelectorAll("link"));
  const preferred = links.find((link) => {
    const rel = link.getAttribute("rel");
    return !rel || rel === "alternate";
  });
  const link = preferred || links[0];
  return link?.getAttribute("href") || link?.textContent?.trim() || "";
}

function nodeText(node, selectors) {
  for (const selector of selectors) {
    const value = node.querySelector(selector)?.textContent?.trim();
    if (value) return value;
  }
  return "";
}

function parseFeed(xmlText) {
  const doc = new DOMParser().parseFromString(xmlText, "text/xml");
  const items = Array.from(doc.querySelectorAll("item"));
  const entries = Array.from(doc.querySelectorAll("entry"));
  return (items.length ? items : entries).slice(0, 30).map((node) => ({
    title: nodeText(node, ["title"]) || "未命名新闻",
    link: linkFrom(node),
    date: nodeText(node, ["pubDate", "updated", "published"]),
    description: stripHtml(nodeText(node, ["description", "summary", "content", "content\\:encoded"]))
  }));
}

function proxyTargets(url) {
  const remoteProxy = `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`;
  if (["localhost", "127.0.0.1"].includes(window.location.hostname)) {
    return [
      `${window.location.origin}/proxy?url=${encodeURIComponent(url)}`,
      remoteProxy
    ];
  }
  return [remoteProxy];
}

function isLocalHost() {
  return ["localhost", "127.0.0.1"].includes(window.location.hostname);
}

async function fetchText(url) {
  let lastError;
  for (const target of proxyTargets(url)) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 9000);
      const response = await fetch(target, { signal: controller.signal });
      clearTimeout(timer);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.text();
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error("Fetch failed");
}

async function fetchStaticNews() {
  const response = await fetch(`data/news.json?v=${Date.now()}`, {
    headers: { accept: "application/json" }
  });
  if (!response.ok) throw new Error(`Static news HTTP ${response.status}`);
  return response.json();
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
  const summary = item.description.length > limit ? `${item.description.slice(0, limit).trim()}...` : item.description;
  return summary;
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
    .map(({ linkKey, titleKey, ...item }) => item)
    .sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));
}

function filteredItems() {
  if (state.activeCategory === "全部") return state.items;
  return state.items.filter((item) => item.category === state.activeCategory);
}

function renderTabs() {
  el.topicTabs.innerHTML = "";
  categories.forEach((category) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `topic-tab${category === state.activeCategory ? " active" : ""}`;
    button.textContent = category;
    button.addEventListener("click", () => {
      state.activeCategory = category;
      render();
    });
    el.topicTabs.appendChild(button);
  });
}

function renderLead(items) {
  el.leadPanel.innerHTML = "";
  const lead = items[0];
  if (!lead) {
    el.leadPanel.innerHTML = `
      <div class="placeholder">
        <strong>${state.loadedAt ? "没有匹配信号" : "等待信号输入"}</strong>
        <span>${state.loadedAt ? "换一个分类，或稍后刷新 RSS 来源。" : "刷新后会把最新一条新闻提升到顶部，其余新闻按发布时间排列。"}</span>
      </div>
    `;
    return;
  }

  const card = document.createElement("article");
  card.className = "lead-card";
  const content = document.createElement("div");
  content.className = "lead-content";
  const label = document.createElement("div");
  label.className = "lead-label";
  label.textContent = "Leading Signal";
  const title = document.createElement("h2");
  title.textContent = lead.title;
  title.addEventListener("click", () => window.open(lead.link, "_blank", "noopener,noreferrer"));
  const summary = document.createElement("p");
  summary.textContent = lead.summary;
  const meta = document.createElement("div");
  meta.className = "meta-row";
  [lead.category, lead.source, dateTime(lead.publishedAt)].forEach((value, index) => {
    const tag = document.createElement("span");
    tag.className = index === 0 ? "tag" : "source-tag";
    tag.textContent = value;
    meta.appendChild(tag);
  });

  content.appendChild(label);
  content.appendChild(title);
  content.appendChild(summary);
  content.appendChild(meta);
  card.appendChild(content);
  el.leadPanel.appendChild(card);
}

function renderNews(items) {
  el.newsList.innerHTML = "";
  items.slice(1).forEach((item) => {
    const card = document.createElement("article");
    card.className = "news-card";

    const time = document.createElement("div");
    time.className = "news-time";
    time.appendChild(document.createTextNode(dateTime(item.publishedAt)));
    time.appendChild(document.createElement("br"));
    time.appendChild(document.createTextNode(item.source));

    const body = document.createElement("div");
    body.className = "news-body";
    const title = document.createElement("h3");
    title.textContent = item.title;
    const summary = document.createElement("p");
    summary.textContent = item.summary;
    const meta = document.createElement("div");
    meta.className = "meta-row";
    const category = document.createElement("span");
    category.className = "tag";
    category.textContent = item.category;
    const source = document.createElement("span");
    source.className = "source-tag";
    source.textContent = "RSS 摘要";
    meta.appendChild(category);
    meta.appendChild(source);
    body.appendChild(title);
    body.appendChild(summary);
    body.appendChild(meta);

    const link = document.createElement("a");
    link.className = "open-link";
    link.href = item.link;
    link.target = "_blank";
    link.rel = "noreferrer";
    link.textContent = "原文";

    card.appendChild(time);
    card.appendChild(body);
    card.appendChild(link);
    el.newsList.appendChild(card);
  });
}

function renderSources() {
  el.sourceHealth.innerHTML = "";
  state.feedStatus.forEach((feed) => {
    const row = document.createElement("div");
    row.className = "source-row";
    const status = feed.ok === null ? "待刷新" : feed.ok ? `${feed.count} 条` : "失败";
    const statusClass = feed.ok === null ? "" : feed.ok ? "ok" : "fail";
    row.innerHTML = `<span>${feed.name}</span><span class="${statusClass}">${status}</span>`;
    el.sourceHealth.appendChild(row);
  });
}

function renderMix() {
  el.categoryMix.innerHTML = "";
  const total = Math.max(state.items.length, 1);
  categories.filter((category) => category !== "全部").forEach((category) => {
    const count = state.items.filter((item) => item.category === category).length;
    const row = document.createElement("div");
    row.className = "mix-row";
    row.innerHTML = `
      <span>${category}</span>
      <span>${count}</span>
      <div class="mix-meter"><i style="width:${(count / total) * 100}%"></i></div>
    `;
    el.categoryMix.appendChild(row);
  });
}

function render() {
  const { start, end } = range();
  const items = filteredItems();
  const okSources = state.feedStatus.filter((feed) => feed.ok).length;
  const failedSources = state.feedStatus.filter((feed) => feed.ok === false).length;

  renderTabs();
  renderLead(items);
  renderNews(items);
  renderSources();
  renderMix();

  el.articleCount.textContent = String(state.items.length);
  el.sourceCount.textContent = String(feeds.length);
  el.healthCount.textContent = state.loading ? "读取中" : state.loadedAt ? `${okSources}/${feeds.length}` : "待刷新";
  el.rangeText.textContent = `最近 7 天：${dateOnly(start)} 至 ${dateOnly(end)}。摘要来自 RSS 描述，原文链接始终保留。`;
  el.statusLine.textContent = state.loading
    ? "正在读取 RSS 来源..."
    : state.loadedAt
      ? `显示 ${items.length} 条${state.activeCategory === "全部" ? "" : `“${state.activeCategory}”`}新闻。${failedSources ? `${failedSources} 个来源暂时不可访问。` : "所有来源已响应。"}`
      : "点击“刷新信号”读取最近 7 天 AI 新闻。";
  el.refreshButton.classList.toggle("is-loading", state.loading);
  el.refreshButton.disabled = state.loading;
}

async function loadNews() {
  if (state.loading) return;

  state.loading = true;
  state.feedStatus = feeds.map((feed) => ({ id: feed.id, name: feed.name, ok: null, count: 0 }));
  render();

  try {
    const data = await fetchStaticNews();
    state.items = Array.isArray(data.items) ? data.items : [];
    state.feedStatus = Array.isArray(data.feeds) ? data.feeds : state.feedStatus;
    state.loading = false;
    state.loadedAt = data.generatedAt ? new Date(data.generatedAt).getTime() : Date.now();
    render();
    return;
  } catch (error) {
    if (!isLocalHost()) {
      state.feedStatus = feeds.map((feed) => ({ id: feed.id, name: feed.name, ok: false, count: 0 }));
      state.items = [];
      state.loading = false;
      state.loadedAt = Date.now();
      render();
      return;
    }
  }

  const { start, end } = range();
  const results = [];

  await Promise.all(feeds.map(async (feed) => {
    try {
      const text = await fetchText(feed.url);
      const items = parseFeed(text)
        .map((item) => normalizeItem(item, feed))
        .filter(Boolean)
        .filter((item) => {
          const time = new Date(item.publishedAt).getTime();
          return time >= start.getTime() && time <= end.getTime();
        });
      results.push(...items);
      state.feedStatus = state.feedStatus.map((entry) =>
        entry.id === feed.id ? { ...entry, ok: true, count: items.length } : entry
      );
    } catch (error) {
      state.feedStatus = state.feedStatus.map((entry) =>
        entry.id === feed.id ? { ...entry, ok: false, count: 0 } : entry
      );
    }
    render();
  }));

  state.items = dedupe(results);
  state.loading = false;
  state.loadedAt = Date.now();
  render();
}

el.refreshButton.addEventListener("click", loadNews);
el.clearButton.addEventListener("click", () => {
  state.items = [];
  state.loadedAt = null;
  state.activeCategory = "全部";
  state.feedStatus = feeds.map((feed) => ({ id: feed.id, name: feed.name, ok: null, count: 0 }));
  render();
});

render();
