**English** | [繁體中文](README.zh-TW.md)

# 05 Drive Shortcut Manager

Uses one Google Sheet as a control panel to manage folder numbering, shortcuts and the sorting of new files across an entire shared drive.

> 🎬 **Watch the video, try it right away**: click the image below for a short intro video (one to two minutes; the demo UI and video text are in Chinese), or [open the online demo](https://lewiseaxe.github.io/lab-office-automation-toolkit/drive-organizer/) (all data is fictional, nothing to install).
>
> [![Intro video](../docs/videos/drive-organizer.jpg)](https://lewiseaxe.github.io/lab-office-automation-toolkit/#drive-organizer)

> **Script or AI?** You can now also ask an AI assistant (for example Claude) to tidy up a Drive directly, and for ordinary tidying that is the fastest way.
> The advantage of this scripted version: file permissions stay inside your own Google account at all times and are not handed to an AI or a third-party service, and every step is previewed first and can be undone.
> Use this version when the files are more sensitive, or when company rules do not allow giving Drive access to external tools.

## Problem it solves

The company Drive has many deeply nested folders, and the same marketing file has to appear in two places at once, "by product" and "by customer". When folders need renumbering, there is also the worry of moving things to the wrong place or losing them.

## Features

- **One-click folder renumbering**: back up → preview (dry-run) → validate → execute → full rescan; the most recent run can be undone
- **Automatic remapping of old paths**: after renumbering, old paths written in the code are mapped to the new locations automatically
- **Automatic shortcut creation**: product presentation master files → shortcuts in each product-item folder; customer-specific marketing files → shortcuts under the by-product folder tree
- **Smart inbox**: new files are sorted into the right folder by keyword, with a log of every move
- **Daily automatic sync and time-based trigger management**
- **Weekly maintenance, button health check, key-path diagnostics**
- **Control panel tab**: tick a checkbox to run an action, without opening the code

## Files

| File | Description |
|---|---|
| `apps-script/ShortcutManager.gs` | The complete main script; paste the whole file into Apps Script |
| `apps-script/Addon.gs` | Supplementary script: file suggestions, help hyperlinks, tab clean-up; **goes after the end of the main script** |

## Installation

> Note: the tool's user interface, the sheet tab names and the code comments are in Traditional Chinese. Menu names are quoted here in Chinese so they match what you see on screen.

1. Create a spreadsheet → Apps Script → paste in `ShortcutManager.gs`, then paste `Addon.gs` at the end (or put it in a separate file).
2. Replace `ROOT_FOLDER_ID` with the root folder ID of your shared drive.
3. Reload the spreadsheet → menu 「🎯 工具 → 🔄 重建 / 整理版面 → 🛠️ 初始化控制台（建分頁+裝勾選觸發器）」 (Tools → Rebuild / tidy layout → Initialize control panel).
4. Run 「🎯 工具 → ⏰ 自動化設定 → 安裝每日 03:00 同步」 (Tools → Automation settings → Install daily 03:00 sync) once.

## Adapting it to your folder structure

`DM_FILE_MAP` (marketing file name mapping), `HOSPITAL_PRODUCT_DM_MAP` (customer ↔ product item) and the product-item keyword lists are all demo content.
Change them to your own folder names and rules. The folder naming convention is "number_name", for example `3.001_範例醫院A` (Example Hospital A) and `05~07_產品05 1.0~3.0` (Product 05 1.0–3.0).
