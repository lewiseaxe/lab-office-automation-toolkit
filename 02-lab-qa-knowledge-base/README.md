**English** | [繁體中文](README.zh-TW.md)

# 02 Lab Q&A Knowledge Base

A web page shared by lab members for logging and looking up instrument problems: when you hit an error code, search first; if nothing is found, add a record, so the next person does not have to look it up again.

> 🎬 **Watch the video, try it right away**: click the image below for a short intro video (about a minute, in English), or [open the online demo](https://lewiseaxe.github.io/lab-office-automation-toolkit/en/qa-knowledge-base/) (all data is fictional, nothing to install).
>
> [![Intro video](../docs/videos/en/qa-knowledge-base.jpg)](https://lewiseaxe.github.io/lab-office-automation-toolkit/en/#qa-knowledge-base)

## Problem it solves

The causes of and fixes for instrument problems used to be scattered across personal notes and chat history, so the same error was looked up and asked about again and again.

## Features (5 tabs)

- **🔍 Smart search**: full-text keywords plus tag filters, with matches highlighted across fields
- **🚨 Open issues overview**: lists problems that are 「待處理」 (pending) or 「確認中」 (under review), calculates the number of days waiting, color-codes by waiting time, and flags records with no cause filled in
- **📋 Problem records**: add / edit / delete; fields include error code, severity, cause analysis, solution, tags, SOP document link and status
- **📚 NotebookLM**: opens the lab's NotebookLM notebook directly, to look up the manufacturer's SOPs by asking the AI
- **⚙️ Settings**: usage guide, JSON export for backup, clear cache

## Architecture

```
index.html (single file, hosted on a static host)
   ├─ localStorage: local cache
   ├─ apps-script/Code.gs ⇄ Google Sheets tab 「知識庫」
   └─ NotebookLM (external link)
```

The tab name 「知識庫」 (knowledge base) is used by the code and must stay as it is.

## Installation

> Note: the tool's user interface, the sheet tab names and the code comments are in Traditional Chinese.

1. Create a Google Sheet, open Apps Script, and paste in `apps-script/Code.gs`.
2. Deploy as a web app and copy the `/exec` URL. Open `your-url/exec?action=ping` in a browser; if the response starts with `{"ok":true,"pong":true`, it is working.
3. In `index.html`:
   - Replace `DEFAULT_GAS_URL` with your `/exec` URL
   - Replace `YOUR_SPREADSHEET_ID` with the spreadsheet ID
   - Replace `YOUR_NOTEBOOK_ID` with the ID from your NotebookLM notebook URL
4. Upload `index.html` to a static host.

## Security settings (required)

- **Always set an access code**: in Apps Script, open "Project Settings → Script Properties" and add `ACCESS_CODE`. Without it, the back end refuses all reads and writes (`ping` only reports that it is reachable and returns no data). Colleagues are asked for the code the first time they open the page, and their browser remembers it.
- **Keep keys only in Script Properties**. Never write them into `index.html`; anyone can read the page source.
- **URLs work like keys**: share the `/exec` URL and the page URL only with colleagues, and never post them publicly.

The problem records originally shown on the page have been cleared in this public version; when the page loads, it fetches data from your own spreadsheet.

> Note: the page contains an AI-assist feature that calls the Claude API directly from the browser. No key is included in the code, so this feature does not work in the public version.
> To enable it, change it so the Apps Script back end makes the call, with the key stored in Script Properties. Do not put the key in the front-end HTML, where anyone can see it.
