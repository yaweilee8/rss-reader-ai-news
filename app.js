const mainstreamFeeds = [
  {
    name: "BBC World",
    url: "https://feeds.bbci.co.uk/news/world/rss.xml",
    note: "国际新闻"
  },
  {
    name: "Reuters Top",
    url: "https://feeds.reuters.com/reuters/topNews",
    note: "全球快讯"
  },
  {
    name: "The Guardian World",
    url: "https://www.theguardian.com/world/rss",
    note: "深度报道"
  },
  {
    name: "New York Times",
    url: "https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml",
    note: "头条"
  },
  {
    name: "Financial Times",
    url: "https://www.ft.com/?format=rss",
    note: "商业财经"
  }
];

const aiNewsFeeds = [
  {
    id: "openai-news",
    name: "OpenAI News",
    url: "https://openai.com/news/rss.xml",
    type: "official",
    defaultCategory: "大模型"
  },
  {
    id: "anthropic-news",
    name: "Anthropic News",
    url: "https://www.anthropic.com/news/rss.xml",
    type: "official",
    defaultCategory: "大模型"
  },
  {
    id: "deepmind-blog",
    name: "Google DeepMind Blog",
    url: "https://deepmind.google/discover/blog/rss.xml",
    type: "official",
    defaultCategory: "研究论文"
  },
  {
    id: "techcrunch-ai",
    name: "TechCrunch AI",
    url: "https://techcrunch.com/category/artificial-intelligence/feed/",
    type: "media",
    defaultCategory: "AI 产品"
  },
  {
    id: "the-verge-ai",
    name: "The Verge AI",
    url: "https://www.theverge.com/ai-artificial-intelligence/rss/index.xml",
    type: "media",
    defaultCategory: "AI 产品"
  },
  {
    id: "venturebeat-ai",
    name: "VentureBeat AI",
    url: "https://venturebeat.com/category/ai/feed/",
    type: "media",
    defaultCategory: "AI 产品"
  }
];

const aiNewsCategories = [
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

const categoryRules = [
  {
    name: "芯片/算力",
    keywords: ["chip", "gpu", "tpu", "nvidia", "inference", "training", "datacenter", "compute", "semiconductor"]
  },
  {
    name: "融资并购",
    keywords: ["funding", "raises", "raised", "acquisition", "acquires", "merger", "valuation", "ipo", "investment"]
  },
  {
    name: "政策监管",
    keywords: ["policy", "regulation", "regulator", "safety", "copyright", "lawsuit", "antitrust", "privacy", "compliance"]
  },
  {
    name: "开源项目",
    keywords: ["open source", "github", "apache", "mit license", "weights", "model release", "open-weight"]
  },
  {
    name: "研究论文",
    keywords: ["paper", "research", "benchmark", "arxiv", "evaluation", "dataset", "study"]
  },
  {
    name: "大模型",
    keywords: ["model", "llm", "gpt", "claude", "gemini", "llama", "reasoning", "multimodal", "foundation model"]
  },
  {
    name: "AI 产品",
    keywords: ["app", "assistant", "agent", "workspace", "copilot", "search", "browser", "enterprise", "product"]
  }
];

const state = {
  imported: [],
  search: "",
  category: "all",
  sort: "recent",
  useProxy: true,
  preview: {
    feed: null,
    items: []
  },
  timeline: [],
  timelineLoading: false,
  aiNews: {
    items: [],
    failedFeeds: [],
    loading: false,
    category: "全部",
    loadedAt: null
  }
};

const mainstreamList = document.getElementById("mainstreamList");
const importedGrid = document.getElementById("importedGrid");
const emptyState = document.getElementById("emptyState");
const count = document.getElementById("count");
const opmlInput = document.getElementById("opmlInput");
const searchInput = document.getElementById("searchInput");
const categoryFilter = document.getElementById("categoryFilter");
const sortSelect = document.getElementById("sortSelect");
const clearAllBtn = document.getElementById("clearAll");
const loadBundled = document.getElementById("loadBundled");
const previewList = document.getElementById("previewList");
const previewMeta = document.getElementById("previewMeta");
const refreshPreview = document.getElementById("refreshPreview");
const clearPreview = document.getElementById("clearPreview");
const proxyToggle = document.getElementById("proxyToggle");
const timelineList = document.getElementById("timelineList");
const timelineMeta = document.getElementById("timelineMeta");
const loadTimeline = document.getElementById("loadTimeline");
const clearTimeline = document.getElementById("clearTimeline");
const aiNewsList = document.getElementById("aiNewsList");
const aiNewsMeta = document.getElementById("aiNewsMeta");
const refreshAiNews = document.getElementById("refreshAiNews");
const clearAiNews = document.getElementById("clearAiNews");
const aiCategoryFilters = document.getElementById("aiCategoryFilters");

function renderMainstream() {
  mainstreamList.innerHTML = "";
  mainstreamFeeds.forEach((feed) => {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = feed.url;
    a.target = "_blank";
    a.rel = "noreferrer";
    a.textContent = feed.name;
    const span = document.createElement("span");
    span.textContent = feed.note;
    li.appendChild(a);
    li.appendChild(span);
    mainstreamList.appendChild(li);
  });
}

function normalizeFeed(feed) {
  return {
    title: feed.title || "未命名订阅",
    url: feed.url,
    category: feed.category || "导入",
    siteUrl: feed.siteUrl || "",
    addedAt: feed.addedAt || Date.now()
  };
}

function renderImported() {
  const list = state.imported
    .filter((feed) => {
      const hay = `${feed.title} ${feed.url}`.toLowerCase();
      const inSearch = hay.includes(state.search.toLowerCase());
      const inCategory = state.category === "all" || feed.category === state.category;
      return inSearch && inCategory;
    })
    .sort((a, b) => {
      if (state.sort === "az") return a.title.localeCompare(b.title);
      if (state.sort === "za") return b.title.localeCompare(a.title);
      return (b.addedAt || 0) - (a.addedAt || 0);
    });

  importedGrid.innerHTML = "";

  if (!list.length) {
    importedGrid.appendChild(emptyState);
  } else {
    emptyState.remove();
  }

  list.forEach((feed) => {
    const card = document.createElement("div");
    card.className = "card";

    const row = document.createElement("div");
    row.className = "row";

    const h3 = document.createElement("h3");
    h3.textContent = feed.title;

    const previewBtn = document.createElement("button");
    previewBtn.type = "button";
    previewBtn.textContent = "预览";
    previewBtn.addEventListener("click", () => loadPreview(feed));
    row.appendChild(h3);
    row.appendChild(previewBtn);

    const tag = document.createElement("div");
    tag.className = "tag";
    tag.textContent = feed.category;

    const a = document.createElement("a");
    a.href = feed.url;
    a.target = "_blank";
    a.rel = "noreferrer";
    a.textContent = feed.url;

    const site = document.createElement("a");
    site.href = feed.siteUrl || feed.url;
    site.target = "_blank";
    site.rel = "noreferrer";
    site.textContent = feed.siteUrl ? "站点主页" : "RSS 链接";

    card.appendChild(row);
    card.appendChild(tag);
    card.appendChild(a);
    card.appendChild(site);
    importedGrid.appendChild(card);
  });

  count.textContent = `${list.length} 个源`;
}

function parseOpml(xmlText) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, "text/xml");
  const outlines = Array.from(doc.querySelectorAll("outline"));
  const feeds = [];

  outlines.forEach((node) => {
    const url = node.getAttribute("xmlUrl");
    if (!url) return;

    const title =
      node.getAttribute("title") ||
      node.getAttribute("text") ||
      node.getAttribute("description");
    const siteUrl = node.getAttribute("htmlUrl") || "";

    let category = "导入";
    let parent = node.parentElement;
    while (parent && parent.tagName.toLowerCase() === "outline") {
      const parentTitle = parent.getAttribute("title") || parent.getAttribute("text");
      if (parentTitle) {
        category = parentTitle;
        break;
      }
      parent = parent.parentElement;
    }

    feeds.push({ title, url, category, siteUrl });
  });

  return feeds.map(normalizeFeed);
}

function mergeFeeds(newFeeds) {
  const map = new Map(state.imported.map((feed) => [feed.url, feed]));
  newFeeds.forEach((feed) => {
    if (!map.has(feed.url)) {
      map.set(feed.url, feed);
    }
  });
  state.imported = Array.from(map.values());
  localStorage.setItem("rss_imported", JSON.stringify(state.imported));
  updateCategoryOptions();
  renderImported();
}

function loadFromStorage() {
  const raw = localStorage.getItem("rss_imported");
  if (!raw) return;
  try {
    const data = JSON.parse(raw);
    state.imported = Array.isArray(data) ? data.map(normalizeFeed) : [];
  } catch (error) {
    state.imported = [];
  }
}

function updateCategoryOptions() {
  const categories = Array.from(
    new Set(state.imported.map((feed) => feed.category || "导入"))
  ).sort();

  categoryFilter.innerHTML = "";
  const allOption = document.createElement("option");
  allOption.value = "all";
  allOption.textContent = "全部分类";
  categoryFilter.appendChild(allOption);

  categories.forEach((category) => {
    const option = document.createElement("option");
    option.value = category;
    option.textContent = category;
    categoryFilter.appendChild(option);
  });
}

function formatDate(value) {
  if (!value) return "无日期";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "无日期";
  return date.toLocaleString();
}

function formatDateOnly(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "无日期";
  return date.toLocaleDateString();
}

function buildProxyCandidates(url) {
  if (!state.useProxy) return [url];
  const localProxy = `${window.location.origin}/proxy?url=${encodeURIComponent(url)}`;
  const remoteProxy = `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`;
  return [localProxy, remoteProxy];
}

async function fetchWithProxy(url) {
  const candidates = buildProxyCandidates(url);
  let lastError = null;

  for (const target of candidates) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const response = await fetch(target, { signal: controller.signal });
      clearTimeout(timer);
      if (!response.ok) throw new Error("fetch failed");
      return await response.text();
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError || new Error("fetch failed");
}

function getNodeText(node, selectors) {
  for (const selector of selectors) {
    const target = node.querySelector(selector);
    const value = target?.textContent?.trim();
    if (value) return value;
  }
  return "";
}

function getEntryLink(node) {
  const links = Array.from(node.querySelectorAll("link"));
  const alternate = links.find((link) => {
    const rel = link.getAttribute("rel");
    return !rel || rel === "alternate";
  });
  const linkNode = alternate || links[0];
  return linkNode?.getAttribute("href") || linkNode?.textContent?.trim() || "";
}

function stripHtml(value) {
  if (!value) return "";
  const doc = new DOMParser().parseFromString(value, "text/html");
  return (doc.body.textContent || "")
    .replace(/\s+/g, " ")
    .trim();
}

function parseFeedItems(xmlText, limit = 15) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, "text/xml");
  const items = Array.from(doc.querySelectorAll("item"));
  const entries = Array.from(doc.querySelectorAll("entry"));
  const list = items.length ? items : entries;

  return list.slice(0, limit).map((node) => {
    const title =
      node.querySelector("title")?.textContent?.trim() || "未命名条目";
    const link = getEntryLink(node);
    const date =
      node.querySelector("pubDate")?.textContent ||
      node.querySelector("updated")?.textContent ||
      node.querySelector("published")?.textContent;
    const description = getNodeText(node, [
      "description",
      "summary",
      "content",
      "content\\:encoded"
    ]);
    return {
      title,
      link,
      date,
      description: stripHtml(description)
    };
  });
}

function renderPreview() {
  previewList.innerHTML = "";
  if (!state.preview.feed) {
    previewList.innerHTML = `
      <div class="empty">
        <h3>还没有选择订阅</h3>
        <p>在“已导入订阅”中点击预览按钮。</p>
      </div>
    `;
    previewMeta.textContent = "选择任意订阅查看最新条目";
    return;
  }

  if (!state.preview.items.length) {
    previewList.innerHTML = `
      <div class="empty">
        <h3>没有可显示条目</h3>
        <p>可能是源不可访问或被浏览器限制跨域。</p>
      </div>
    `;
  } else {
    state.preview.items.forEach((item) => {
      const el = document.createElement("div");
      el.className = "preview-item";

      const a = document.createElement("a");
      a.href = item.link || "#";
      a.target = "_blank";
      a.rel = "noreferrer";
      a.textContent = item.title;

      const meta = document.createElement("div");
      meta.className = "preview-meta";
      meta.textContent = `${formatDate(item.date)} · ${item.link || "无链接"}`;

      el.appendChild(a);
      el.appendChild(meta);
      previewList.appendChild(el);
    });
  }

  previewMeta.textContent = `${state.preview.feed.title} · ${state.preview.items.length} 条`;
}

async function loadPreview(feed) {
  state.preview.feed = feed;
  previewMeta.textContent = "加载中...";
  previewList.innerHTML = `
    <div class="empty">
      <h3>正在获取最新条目</h3>
      <p>如果加载失败，可能需要通过本地服务器访问该页面。</p>
    </div>
  `;

  try {
    const text = await fetchWithProxy(feed.url);
    state.preview.items = parseFeedItems(text);
  } catch (error) {
    state.preview.items = [];
  }

  renderPreview();
}

function renderTimeline() {
  timelineList.innerHTML = "";
  if (!state.timeline.length) {
    timelineList.innerHTML = `
      <div class="empty">
        <h3>时间轴还没有内容</h3>
        <p>点击“拉取全部”开始加载最新条目。</p>
      </div>
    `;
    timelineMeta.textContent = "将所有订阅内容汇总在一个时间线上";
    return;
  }

  state.timeline.forEach((item) => {
    const el = document.createElement("div");
    el.className = "preview-item";

    const a = document.createElement("a");
    a.href = item.link || "#";
    a.target = "_blank";
    a.rel = "noreferrer";
    a.textContent = item.title;

    const meta = document.createElement("div");
    meta.className = "preview-meta";
    meta.textContent = `${formatDate(item.date)} · ${item.source}`;

    el.appendChild(a);
    el.appendChild(meta);
    timelineList.appendChild(el);
  });

  timelineMeta.textContent = `时间轴共 ${state.timeline.length} 条`;
}

async function loadTimelineItems() {
  if (state.timelineLoading) return;
  if (!state.imported.length) {
    state.timeline = [];
    renderTimeline();
    return;
  }

  state.timelineLoading = true;
  timelineMeta.textContent = "正在拉取所有订阅...";
  timelineList.innerHTML = `
    <div class="empty">
      <h3>拉取中</h3>
      <p>如果失败，可能需要开启代理或使用本地服务器。</p>
    </div>
  `;

  const results = [];
  let completed = 0;
  const total = state.imported.length;
  const concurrency = 6;

  async function worker(queue) {
    while (queue.length) {
      const feed = queue.shift();
      try {
        const text = await fetchWithProxy(feed.url);
        const items = parseFeedItems(text).map((item) => ({
          ...item,
          source: feed.title
        }));
        results.push(...items);
      } catch (error) {
        // ignore failed feed
      } finally {
        completed += 1;
        timelineMeta.textContent = `正在拉取所有订阅... ${completed}/${total}`;
      }
    }
  }

  const queue = [...state.imported];
  const workers = Array.from({ length: concurrency }, () => worker(queue));
  await Promise.all(workers);

  results.sort((a, b) => {
    const ta = new Date(a.date || 0).getTime();
    const tb = new Date(b.date || 0).getTime();
    return tb - ta;
  });

  state.timeline = results;
  state.timelineLoading = false;
  renderTimeline();
}

function getRecentRange() {
  const end = new Date();
  const start = new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000);
  return { start, end };
}

function normalizeLink(link) {
  if (!link) return "";
  try {
    const url = new URL(link);
    url.hash = "";
    [
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_content",
      "utm_term",
      "fbclid",
      "gclid"
    ].forEach((param) => url.searchParams.delete(param));
    return url.toString().replace(/\/$/, "");
  } catch (error) {
    return link.trim().toLowerCase();
  }
}

function normalizeTitle(title) {
  return (title || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isOfficialFeed(feedId) {
  return aiNewsFeeds.find((feed) => feed.id === feedId)?.type === "official";
}

function chooseBetterArticle(current, next) {
  if (isOfficialFeed(next.feedId) && !isOfficialFeed(current.feedId)) return next;
  if (!current.summary && next.summary) return next;
  return new Date(next.publishedAt).getTime() > new Date(current.publishedAt).getTime()
    ? next
    : current;
}

function categorizeArticle(title, description, fallback) {
  const haystack = `${title} ${description}`.toLowerCase();
  const match = categoryRules.find((rule) =>
    rule.keywords.some((keyword) => haystack.includes(keyword))
  );
  return match?.name || fallback || "其他";
}

function createSummary(item, source, category) {
  const description = stripHtml(item.description || "");
  if (!description) {
    return `这篇来自 ${source} 的文章发布于 ${formatDateOnly(item.date)}，主题归类为 ${category}。RSS 未提供摘要，请点击原文查看详情。`;
  }

  const limit = /[\u4e00-\u9fff]/.test(description) ? 180 : 320;
  const clipped =
    description.length > limit ? `${description.slice(0, limit).trim()}...` : description;
  return `这篇来自 ${source} 的文章发布于 ${formatDateOnly(item.date)}，主题归类为 ${category}。RSS 摘要显示：${clipped}`;
}

function normalizeAiArticle(item, feed) {
  const publishedAt = new Date(item.date);
  if (!item.title || !item.link || Number.isNaN(publishedAt.getTime())) return null;

  const category = categorizeArticle(item.title, item.description, feed.defaultCategory);
  const summary = createSummary(item, feed.name, category);
  const linkKey = normalizeLink(item.link);

  return {
    id: linkKey || normalizeTitle(item.title),
    title: item.title,
    link: item.link,
    source: feed.name,
    publishedAt: publishedAt.toISOString(),
    category,
    summary,
    rawDescription: item.description || "",
    feedId: feed.id,
    linkKey,
    titleKey: normalizeTitle(item.title)
  };
}

function dedupeAiArticles(items) {
  const byLink = new Map();
  items.forEach((item) => {
    const key = item.linkKey || item.titleKey;
    if (!key) return;
    const existing = byLink.get(key);
    byLink.set(key, existing ? chooseBetterArticle(existing, item) : item);
  });

  const byTitle = new Map();
  Array.from(byLink.values()).forEach((item) => {
    const key = item.titleKey || item.linkKey;
    const existing = byTitle.get(key);
    byTitle.set(key, existing ? chooseBetterArticle(existing, item) : item);
  });

  return Array.from(byTitle.values())
    .map(({ linkKey, titleKey, ...item }) => item)
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
}

function renderAiCategoryFilters() {
  aiCategoryFilters.innerHTML = "";
  aiNewsCategories.forEach((category) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = category === state.aiNews.category ? "chip active" : "chip";
    button.textContent = category;
    button.addEventListener("click", () => {
      state.aiNews.category = category;
      renderAiNews();
    });
    aiCategoryFilters.appendChild(button);
  });
}

function renderAiNews() {
  renderAiCategoryFilters();
  aiNewsList.innerHTML = "";

  if (state.aiNews.loading) {
    aiNewsList.innerHTML = `
      <div class="empty">
        <h3>正在拉取 AI 新闻</h3>
        <p>会聚合固定 AI RSS 源，并只保留最近 7 天内容。</p>
      </div>
    `;
    return;
  }

  const visibleItems = state.aiNews.items.filter((item) => {
    return state.aiNews.category === "全部" || item.category === state.aiNews.category;
  });

  if (!state.aiNews.loadedAt) {
    aiNewsList.innerHTML = `
      <div class="empty">
        <h3>还没有加载 AI 新闻</h3>
        <p>点击“刷新 AI 新闻”开始聚合最近 7 天的 RSS 内容。</p>
      </div>
    `;
    aiNewsMeta.textContent = `最近 7 天 · ${aiNewsFeeds.length} 个固定来源`;
    return;
  }

  if (!visibleItems.length) {
    aiNewsList.innerHTML = `
      <div class="empty">
        <h3>没有匹配的 AI 新闻</h3>
        <p>最近 7 天内没有找到该分类内容，或 RSS 源暂时不可访问。</p>
      </div>
    `;
  } else {
    visibleItems.forEach((item) => {
      const el = document.createElement("article");
      el.className = "news-item";

      const a = document.createElement("a");
      a.href = item.link;
      a.target = "_blank";
      a.rel = "noreferrer";
      a.textContent = item.title;

      const meta = document.createElement("div");
      meta.className = "preview-meta";
      meta.textContent = `${item.source} · ${formatDate(item.publishedAt)} · ${item.category}`;

      const summary = document.createElement("p");
      summary.textContent = item.summary;

      const source = document.createElement("a");
      source.href = item.link;
      source.target = "_blank";
      source.rel = "noreferrer";
      source.className = "source-link";
      source.textContent = "查看原文";

      el.appendChild(a);
      el.appendChild(meta);
      el.appendChild(summary);
      el.appendChild(source);
      aiNewsList.appendChild(el);
    });
  }

  const { start, end } = getRecentRange();
  const failedText = state.aiNews.failedFeeds.length
    ? ` · ${state.aiNews.failedFeeds.length} 个来源失败`
    : "";
  aiNewsMeta.textContent = `最近 7 天：${formatDateOnly(start)} 至 ${formatDateOnly(end)} · ${state.aiNews.items.length} 条${failedText}`;
}

async function loadAiNews() {
  if (state.aiNews.loading) return;

  state.aiNews.loading = true;
  state.aiNews.failedFeeds = [];
  renderAiNews();

  const { start, end } = getRecentRange();
  const results = [];

  await Promise.all(
    aiNewsFeeds.map(async (feed) => {
      try {
        const text = await fetchWithProxy(feed.url);
        const items = parseFeedItems(text, 30)
          .map((item) => normalizeAiArticle(item, feed))
          .filter(Boolean)
          .filter((item) => {
            const time = new Date(item.publishedAt).getTime();
            return time >= start.getTime() && time <= end.getTime();
          });
        results.push(...items);
      } catch (error) {
        state.aiNews.failedFeeds.push(feed.name);
      }
    })
  );

  state.aiNews.items = dedupeAiArticles(results);
  state.aiNews.loading = false;
  state.aiNews.loadedAt = Date.now();
  renderAiNews();
}

opmlInput.addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  const text = await file.text();
  const feeds = parseOpml(text);
  mergeFeeds(feeds);
  opmlInput.value = "";
});

searchInput.addEventListener("input", (event) => {
  state.search = event.target.value.trim();
  renderImported();
});

categoryFilter.addEventListener("change", (event) => {
  state.category = event.target.value;
  renderImported();
});

sortSelect.addEventListener("change", (event) => {
  state.sort = event.target.value;
  renderImported();
});

clearAllBtn.addEventListener("click", () => {
  state.imported = [];
  localStorage.removeItem("rss_imported");
  updateCategoryOptions();
  renderImported();
});

loadBundled.addEventListener("click", async () => {
  try {
    const response = await fetch("hn-popular-blogs-2025.opml");
    if (!response.ok) throw new Error("加载失败");
    const text = await response.text();
    const feeds = parseOpml(text);
    mergeFeeds(feeds);
  } catch (error) {
    alert("无法读取示例文件，请使用右上角按钮手动选择 OPML 文件。");
  }
});

async function autoImportBundledIfEmpty() {
  if (state.imported.length) return;
  try {
    const response = await fetch("hn-popular-blogs-2025.opml");
    if (!response.ok) throw new Error("加载失败");
    const text = await response.text();
    const feeds = parseOpml(text);
    mergeFeeds(feeds);
  } catch (error) {
    // ignore auto import failure
  }
}

proxyToggle.addEventListener("change", (event) => {
  state.useProxy = event.target.checked;
});

refreshPreview.addEventListener("click", () => {
  if (state.preview.feed) loadPreview(state.preview.feed);
});

clearPreview.addEventListener("click", () => {
  state.preview.feed = null;
  state.preview.items = [];
  renderPreview();
});

loadTimeline.addEventListener("click", () => {
  loadTimelineItems();
});

clearTimeline.addEventListener("click", () => {
  state.timeline = [];
  renderTimeline();
});

refreshAiNews.addEventListener("click", () => {
  loadAiNews();
});

clearAiNews.addEventListener("click", () => {
  state.aiNews.items = [];
  state.aiNews.failedFeeds = [];
  state.aiNews.category = "全部";
  state.aiNews.loadedAt = null;
  renderAiNews();
});

renderMainstream();
loadFromStorage();
updateCategoryOptions();
renderImported();
renderPreview();
renderTimeline();
renderAiNews();
autoImportBundledIfEmpty().then(() => {
  if (state.imported.length) loadTimelineItems();
});
setInterval(() => {
  if (state.imported.length) loadTimelineItems();
}, 5 * 60 * 1000);
