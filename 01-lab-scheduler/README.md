**English** | [繁體中文](README.zh-TW.md)

# 01 Lab Scheduler

An automatic scheduling tool for a lab: manage staff, experiments and shared instruments, generate the whole month's schedule with one click, then fine-tune it by drag and drop.

> 🎬 **Watch the video, try it right away**: click the image below for a short intro video (about a minute, in English), or [open the online demo](https://lewiseaxe.github.io/lab-office-automation-toolkit/en/scheduler/) (all data is fictional, nothing to install).
>
> [![Intro video](../docs/videos/en/scheduler.jpg)](https://lewiseaxe.github.io/lab-office-automation-toolkit/en/#scheduler)

## Problem it solves

Scheduling used to mean about 2–3 hours of manual work in Excel every month, while keeping track of all of the following at once:
- Each person's skill level (new hire / level 1, level 2, level 3), weekday / weekend shifts, and leave or long leave
- The order between experiments (for example, DNA pre-processing must come before PCR, and PCR before sequencing)
- How many batches each shared instrument can run per day, and which days it is down

## Features

- **Automatic scheduling engine**: assigns work using six weighted layers, "rotation → avoid excessive hours → primary owner → personal specialty → level match → hours that day", with balanced working hours as the main goal
- **Hourglass-shaped dependency workflow**: each experiment can have prerequisites (all completed, or any one completed) and can be grouped so that one person runs the whole group
- **Shared instrument capacity**: batches per day, downtime days
- **Two views**: calendar view and staff matrix view; both support drag and drop
- **Schedule change notes**: detected automatically, with manual additions
- **Cloud sync**: reads from and writes to Google Sheets, with automatic backup and restore

## Architecture

```
index.html (single-file front end, hosted on a static host such as Cloudflare Pages)
   ⇅  fetch
apps-script/Code.gs (Google Apps Script Web App)
   ⇅
Google Sheets tabs: 人員資料, 實驗項目, 排班_YYYY_MM, 排班總表
```

The tab names are used by the code and must stay as they are: 人員資料 (staff), 實驗項目 (experiments), 排班_YYYY_MM (schedule for one month), 排班總表 (master schedule).

## Installation

> Note: the tool's user interface, the sheet tab names and the code comments are in Traditional Chinese.

1. Create a Google Sheet, open Apps Script, and paste in `apps-script/Code.gs`.
2. Replace `SPREADSHEET_ID` with the ID of that spreadsheet.
3. Deploy as a web app (Execute as: Me; Who has access: Anyone) and copy the `/exec` URL.
4. Open `index.html` and replace `DEFAULT_GAS_URL` with the URL from the previous step; also replace `YOUR_SPREADSHEET_ID` in the spreadsheet link.
5. Upload `index.html` to a static host.
6. **Login credentials**: the `admin` / `change-me` in `index.html` is only a demo front-end gate, and anyone can see it in the page source. What actually keeps outsiders out is the `ACCESS_CODE` below; you can also restrict the URL to your company domain.

## Security settings (required)

- **Always set an access code**: in Apps Script, open "Project Settings → Script Properties" and add `ACCESS_CODE`. Without it, the back end refuses all reads and writes. Colleagues are asked for the code the first time they open the page, and their browser remembers it.
- **Keep keys only in Script Properties**. Never write them into `index.html`; anyone can read the page source.
- **URLs work like keys**: share the `/exec` URL and the page URL only with colleagues, and never post them publicly.

## Built-in demo configuration

The code ships with a demo configuration: 6 staff members (小A to 小F, i.e. Staff A to Staff F, including one marked 「停用中」 "inactive" to demonstrate the long-leave feature), 25 experiments and 2 shared instruments.
This configuration was adapted from the real usage scenario. Names are anonymized, and personal details such as leave dates and who is mentoring a new hire were removed. Experiments were renamed to placeholders such as 「實驗1」 (Experiment 1) and 「報告1」 (Report 1), keeping the original order and dependencies so the setup is easy to follow.
For real use, change them to your own staff and experiments on the 「👤 人員設定」 (Staff settings) and 「實驗流程」 (Experiment workflow) pages.
