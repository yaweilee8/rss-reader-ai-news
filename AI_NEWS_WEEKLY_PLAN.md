# 本周 AI 新闻第一版方案：RSS 聚合与摘要

## 目标

第一版先实现一个稳定、低成本、可验证的“本周 AI 新闻”功能：

- 从固定 AI 新闻 RSS 源拉取文章。
- 只展示最近 7 天发布的内容。
- 自动去重、基础分类。
- 使用 RSS 自带标题、描述和来源信息生成简短中文摘要。
- 保留原文链接，方便核对事实。

第一版不接入 LLM API，不做全文抓取，不做深度趋势分析。这样可以先把新闻收集、筛选和展示链路跑通。

## 时间范围定义

“本周”统一定义为最近 7 天。

规则：

- 以用户打开页面或执行刷新时的当前时间为结束时间。
- 开始时间 = 当前时间减去 7 天。
- 只保留 `publishedAt` 或 `pubDate` 落在这个区间内的文章。
- 缺少发布时间的文章不进入“本周 AI 新闻”，但可以在日志或调试信息里记录。

示例：

如果当前日期是 `2026-06-16`，则筛选范围是：

```text
2026-06-09 00:00 至 2026-06-16 当前时间
```

具体实现时可以按日期粒度显示为：

```text
最近 7 天：2026-06-09 至 2026-06-16
```

## 第一版功能范围

### 包含

- AI RSS 源配置
- RSS 拉取
- 最近 7 天筛选
- 文章去重
- 规则分类
- RSS 描述摘要
- 中文界面展示
- 原文链接跳转
- 基础错误提示

### 不包含

- LLM 自动总结
- 全文网页抓取
- 登录、收藏、同步
- 多语言翻译质量优化
- 个性化推荐
- 投资/创业影响分析
- 自动生成深度周报

## RSS 源候选

第一版建议先使用稳定、主题明确的 RSS 源，不追求数量过多。

### 官方源

```text
OpenAI News
https://openai.com/news/rss.xml

Anthropic News
https://www.anthropic.com/news/rss.xml

Google DeepMind Blog
https://deepmind.google/discover/blog/rss.xml
```

### 媒体源

```text
TechCrunch AI
https://techcrunch.com/category/artificial-intelligence/feed/

The Verge AI
https://www.theverge.com/ai-artificial-intelligence/rss/index.xml

VentureBeat AI
https://venturebeat.com/category/ai/feed/
```

### 后续可加入

```text
MIT Technology Review AI
Reuters Technology
NVIDIA Blog
Microsoft AI Blog
Meta AI Blog
Hugging Face Blog
```

这些源可以第二版再验证 RSS 地址和稳定性，避免第一版源太多导致调试成本上升。

## 数据结构设计

### Feed 配置

```json
{
  "id": "openai-news",
  "name": "OpenAI News",
  "url": "https://openai.com/news/rss.xml",
  "type": "official",
  "defaultCategory": "大模型",
  "language": "en",
  "priority": "high"
}
```

字段说明：

- `id`: 内部唯一标识。
- `name`: 展示给用户的来源名称。
- `url`: RSS 地址。
- `type`: 来源类型，例如 `official`、`media`。
- `defaultCategory`: 无法通过关键词分类时的默认分类。
- `language`: 原文语言。
- `priority`: 后续排序或重要性标记使用。

### 文章数据

```json
{
  "id": "hash-of-link-or-title",
  "title": "Article title",
  "link": "https://example.com/article",
  "source": "OpenAI News",
  "publishedAt": "2026-06-16T08:00:00.000Z",
  "category": "大模型",
  "summary": "中文摘要文本",
  "rawDescription": "RSS description",
  "feedId": "openai-news"
}
```

## 处理流程

### 1. 拉取 RSS

对每个 RSS 源发起请求，解析 XML。

需要兼容字段：

- `item.title`
- `item.link`
- `item.pubDate`
- `item.description`
- `item.content:encoded`
- Atom 格式里的 `entry.title`、`entry.link`、`entry.updated`

容错要求：

- 单个 RSS 源失败时，不影响其他源。
- 页面显示失败源数量。
- 控制台或调试区域记录失败原因。

### 2. 规范化文章

把不同 RSS 格式统一成内部文章结构：

```text
title
link
source
publishedAt
rawDescription
feedId
```

处理规则：

- 标题为空的文章丢弃。
- 链接为空的文章丢弃。
- 时间无法解析的文章不进入最近 7 天列表。
- 描述字段去除 HTML 标签。

### 3. 筛选最近 7 天

筛选条件：

```text
publishedAt >= now - 7 days
publishedAt <= now
```

排序：

```text
publishedAt 从新到旧
```

### 4. 去重

第一版用简单规则即可：

优先按链接去重：

```text
normalizedLink = 去掉 URL hash、常见 tracking 参数后的 link
```

如果链接不同但标题高度相似，再按标题去重：

```text
normalizedTitle = 小写 + 去标点 + 去多余空格
```

保留策略：

- 官方源优先于媒体源。
- 发布时间较新的优先。
- 描述更完整的优先。

### 5. 分类

第一版使用关键词规则分类。

分类建议：

```text
大模型
AI 产品
芯片/算力
融资并购
政策监管
开源项目
研究论文
其他
```

关键词示例：

```text
大模型：
model, LLM, GPT, Claude, Gemini, Llama, reasoning, multimodal

AI 产品：
app, assistant, agent, workspace, copilot, search, browser, enterprise

芯片/算力：
chip, GPU, TPU, NVIDIA, inference, training, datacenter, compute

融资并购：
funding, raises, acquisition, acquires, merger, valuation, IPO

政策监管：
policy, regulation, safety, copyright, lawsuit, antitrust, privacy

开源项目：
open source, GitHub, Apache, MIT license, weights, release

研究论文：
paper, research, benchmark, arXiv, evaluation, dataset
```

如果命中多个分类：

- 优先使用更具体的分类，例如 `芯片/算力` 高于 `AI 产品`。
- 无匹配时使用 feed 的 `defaultCategory`。
- 仍无法判断则归为 `其他`。

### 6. 生成摘要

第一版不调用 LLM，只做 RSS 描述摘要。

摘要来源优先级：

1. `description`
2. `content:encoded`
3. 标题

处理规则：

- 去掉 HTML 标签。
- 去掉多余空格和换行。
- 截断到 120-180 个中文字符或 240-360 个英文字符。
- 如果原文是英文，第一版可以先保留英文摘要；如果项目已有中文处理能力，再做简单中文模板。

中文展示模板：

```text
这篇来自 {source} 的文章发布于 {date}，主题归类为 {category}。RSS 摘要显示：{description}
```

如果没有 description：

```text
这篇来自 {source} 的文章发布于 {date}，主题归类为 {category}。RSS 未提供摘要，请点击原文查看详情。
```

注意：

- 这里的“摘要”是基于 RSS 原始描述，不是 AI 深度总结。
- 页面上建议标注“摘要来自 RSS 描述”。

## 前端展示方案

### 页面入口

增加一个明显入口：

```text
本周 AI 新闻
```

可以做成：

- 顶部 Tab
- 侧边栏分类
- 首页筛选按钮

具体形式取决于当前项目结构。

### 页面信息结构

```text
本周 AI 新闻
最近 7 天：2026-06-09 至 2026-06-16
已聚合 6 个来源，找到 24 条新闻

[全部] [大模型] [产品] [芯片/算力] [融资并购] [政策监管] [开源] [研究论文]

新闻卡片：
标题
来源 / 发布时间 / 分类
RSS 摘要
原文链接
```

### 交互要求

- 点击分类按钮过滤文章。
- 点击标题或“原文”打开外部链接。
- 加载中显示状态。
- 某些 RSS 源失败时显示简短提示。
- 没有最近 7 天新闻时显示空状态。

## Codex 执行提示词

后续确认执行时，可以直接让 Codex 按这个提示词改项目：

```text
请基于 AI_NEWS_WEEKLY_PLAN.md 实现第一版“本周 AI 新闻”功能。

范围：
1. 只做 RSS 聚合与 RSS 描述摘要；
2. “本周”定义为最近 7 天；
3. 不接入 LLM API；
4. 不做全文抓取；
5. 不引入复杂后端，优先沿用当前项目结构。

实现要求：
1. 检查 app.js、index.html、styles.css、package.json；
2. 添加 AI RSS 源配置；
3. 拉取并解析 RSS；
4. 过滤最近 7 天；
5. 去重、分类、生成 RSS 摘要；
6. 在页面上增加“本周 AI 新闻”入口和列表；
7. 保留原文链接；
8. 完成后运行现有测试或最小可行验证。

先说明将修改哪些文件，再开始执行。
```

## 验收标准

第一版完成后，应满足：

- 页面能看到“本周 AI 新闻”入口。
- 时间范围显示为最近 7 天。
- 只展示最近 7 天内发布的文章。
- 每条新闻包含标题、来源、发布时间、分类、RSS 摘要、原文链接。
- 至少支持 5 个 AI RSS 源。
- 单个 RSS 源失败不会导致整个页面不可用。
- 能按分类过滤。
- 同一链接不会重复出现。
- 没有 LLM API Key 也能正常运行。

## 风险与处理

### RSS 源跨域限制

如果浏览器直接请求 RSS 出现 CORS 问题，需要改成：

- 使用现有项目里的后端脚本代理请求；
- 或增加一个简单本地 API；
- 或使用已有 RSS 解析服务。

第一版优先检查当前项目是否已有 RSS 拉取方式，再决定。

### RSS 格式不统一

不同来源可能使用 RSS、Atom 或不同字段名。

处理方式：

- 做统一 normalize 函数。
- 对缺字段的文章跳过或降级展示。

### 摘要质量有限

RSS 描述通常较短，有些来源不给完整摘要。

处理方式：

- 明确标注“摘要来自 RSS 描述”。
- 没有摘要时提示点击原文。
- 第二版再考虑 LLM 摘要。

### 新闻分类不准确

关键词规则只能做到基本分类。

处理方式：

- 提供“全部”视图。
- 分类作为辅助信息，不作为事实判断。
- 后续根据真实新闻样本逐步优化关键词。

## 后续第二版方向

第一版稳定后，再考虑：

- LLM 中文摘要
- 本周趋势总结
- 对开发者/创业者/投资者的影响分析
- 文章收藏
- OPML 导入 AI 源
- 每周自动生成 Markdown 周报
- 邮件或通知推送
