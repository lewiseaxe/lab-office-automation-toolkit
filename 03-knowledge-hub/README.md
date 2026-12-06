**English** | [繁體中文](README.zh-TW.md)

# 03 Knowledge Hub: AI Digests of Literature and News

Collects literature and industry news automatically around the clock, uses Gemini to summarize them into key points sales staff can understand and use in customer conversations, and sends a weekly knowledge digest every Monday.

> 🎬 **Watch the video, try it right away**: click the image below for a short intro video (one to two minutes; the demo UI and video text are in Chinese), or [open the online demo](https://lewiseaxe.github.io/lab-office-automation-toolkit/literature-digest/) (all data is fictional, nothing to install).
>
> [![Intro video](../docs/videos/literature-digest.jpg)](https://lewiseaxe.github.io/lab-office-automation-toolkit/#literature-digest)

## Problem it solves

Sales and marketing have to digest large volumes of medical literature and market news, and reading and summarizing by hand takes a lot of time. Competitor, regulatory and government tender developments are also hard to follow in time.

## Features

- **Two engines**:
  - Literature: drop a PDF into the Drive "inbox" folder → the AI names it, summarizes the key data and lists questions a doctor might ask → written to the 「文獻新知庫」 (literature library) tab
  - News: reads the RSS list in the 「RSS設定」 (RSS settings) tab of the spreadsheet (PubMed, journals, Google News, government sites) → written to the 「市場情報站」 (market intelligence) tab
- **Keyword gate before calling the AI**: unrelated news is dropped straight away, which saves AI quota and reduces noise
- **Sales conversation openers**: each news item comes with one line that can be used as an ice-breaker with a customer
- **De-duplication**: title normalization and near-duplicate detection
- **Government tender radar**: tracks tender keywords via RSS and writes to the 「政府標案」 (government tenders) tab
- **Web App**: a search interface that works on a phone, with tabs, quick tag filters and one-click copy
- **Weekly knowledge digest**: every Monday, automatically emails the literature, news and tenders added that week

## Files

| File | Description |
|---|---|
| `apps-script/Code.gs` | Main script (CONFIG is collected at the top) |
| `apps-script/WebApp.html` | Search interface |
| `data/RSS_import.tsv` | Sample RSS list; can be pasted as a whole into the 「RSS設定」 tab |
| `data/標案RSS_import.tsv` | Sample government tender RSS list |
| `docs/` | Installation and upgrade notes, how to create a PubMed RSS feed, a curated RSS list, and notes on the tender feature (in Chinese) |

## Installation highlights

> Note: the tool's user interface, the sheet tab names and the code comments are in Traditional Chinese. Tab and menu names are quoted here in Chinese because the code uses them as they are.

1. Open Apps Script from the spreadsheet and paste in `Code.gs` and `WebApp.html`.
2. Fill in `CONFIG`: `SHEET_ID`, `INBOX_FOLDER_ID`, `PROCESSED_FOLDER_ID`, `NOTIFY_EMAILS`, `WEBAPP_URL`.
3. **Do not write the Gemini API key into the code**: follow `docs/安裝與升級說明.md` (in Chinese), run `setApiKey('your-key')` once to store it in Script Properties, then delete that line.
4. Reload the spreadsheet → menu 「🤖 AI 分析 → ⏰ 初始化排版與排程」 (AI analysis → Initialize layout and triggers).

## Adapting it to your domain

`Code.gs` is a generic template: product lines use the placeholders 「產品A～產品F」 (Product A to Product F), keywords are placeholder strings such as 「產品A關鍵字1」 (Product A keyword 1), and the sample RSS URLs are `example.com`.
Before going live, search for 「產品A」, 「競品A」 (Competitor A), 「本公司的產品」 (our company's product) and `example.com`, and replace them with your own products, keywords, competitors and RSS sources.
There are four places to change: `CONFIG.INCLUDE_KEYWORDS` (the keyword gate), `detectProductTag` / `detectBidTag` (automatic product tagging), the four AI prompts (`build...Prompt`), and the two RSS lists in `data/`.
A comparison table of free-tier and paid-tier parameters is located above `CONFIG`.
