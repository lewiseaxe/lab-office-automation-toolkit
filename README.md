**English** | [繁體中文](README.zh-TW.md)

# Lab & Sales-Ops Automation Toolkit

> Lab & sales-ops automation toolkit built on Google Apps Script, Google Sheets and plain HTML.
> Five tools already used daily at a genetic-testing lab and by the author (a troubleshooting knowledge base, AI digests of literature and news, a LINE bot that reads business cards, a morning email briefing, and Google Drive shortcut management), plus one — staff scheduling — currently in pilot.

What these tools have in common: **they hand the repetitive, error-prone daily chores of a lab and a sales team over to code.** None of them needs a server of your own.
Data lives in Google Sheets, the back end is Google Apps Script, and the front end is a single HTML file that can be hosted on a free static host such as Cloudflare Pages.

## Main tools (3)

Built around the actual workflows of the lab and the sales team, and used by the team every day.

| # | Tool | Problem it solves | Tech |
|---|---|---|---|
| 02 | [Lab Q&A Knowledge Base](02-lab-qa-knowledge-base/) | Fixes for instrument problems were scattered across personal notes and chats, so the same problem was looked up again and again | Single-file HTML + Apps Script + Sheets + NotebookLM |
| 03 | [Knowledge Hub: AI Digests of Literature and News](03-knowledge-hub/) | Sales staff have no time to read large volumes of literature and industry news, and miss what competitors and government tenders are doing | Apps Script + Gemini API + RSS + Web App |
| 06 | [Business Card LINE Bot](06-business-card-line-bot/) | Business cards sat in each person's phone; when a colleague left, the contact was lost and handovers could not find the right person | Apps Script + LINE Messaging API + Sheets |

## AI workflow examples (2)

Both of these jobs can now be given directly to an AI assistant (for example Claude). The point of including them is not the code itself, but **how to set rules for the AI**, and **when to use code and when to hand the job to AI**.

| # | Example | Problem it solves | Key point |
|---|---|---|---|
| 04 | [Morning Admin Briefing](04-morning-admin-briefing/) | A lot of time every morning goes into reading email, checking the calendar and working out how to reply | The full instructions and rules given to the AI: how email is classified, and what it may only draft and must never send itself |
| 05 | [Drive Shortcut Manager](05-drive-shortcut-manager/) | The company's Drive folders are many and deep, files are hard to find, and moving folders risks putting things in the wrong place | The scripted version keeps file permissions inside your own Google account, which suits teams that do not want to hand their files to an AI; ordinary tidying can simply be given to an AI |

## Currently piloting (1)

Built, demoed, and being tried out at the lab — not yet the team's daily default.

| # | Tool | Problem it solves | Tech |
|---|---|---|---|
| 01 | [Lab Scheduler](01-lab-scheduler/) | Manual monthly scheduling took 2–3 hours and had to account for skill levels, instrument capacity and the order in which experiments must run | Single-file HTML + Apps Script + Sheets |

Each folder has its own `README.md` that explains how to install the tool and which settings to fill in.

## Try it online

All six tools have a demo version that works as soon as you open the page: https://lewiseaxe.github.io/lab-office-automation-toolkit/en/ (Chinese version: https://lewiseaxe.github.io/lab-office-automation-toolkit/)

The demos live in `docs/`. The scheduler and knowledge base demos are generated from the production versions by [`tools/build_demo.py`](tools/build_demo.py): no back end, no login for the scheduler, experiment names replaced with placeholders such as Experiment 1 and Report 1, and a few fictional records pre-loaded in the knowledge base. Data stays only in the visitor's own browser. The other four (literature digest, business card bot, morning briefing, folder organizer) need LINE, Gmail, AI or a Google account to actually run, so their demos are interactive screens simulated with fictional data. The English demos in `docs/en/` are built from the Chinese ones: the scheduler and knowledge base pages are translated at build time from a table in `tools/i18n/`, so their logic stays identical.
After changing the production version of the scheduler or the knowledge base, run this again to update those two demos:

```bash
python tools/build_demo.py
```

## Common setup (Apps Script tools)

> Note: the tools' user interface, the sheet tab names and the code comments are in Traditional Chinese. Menu and tab names quoted in these READMEs are kept in Chinese, with an English gloss, so they match what you see on screen and in the code.

1. Create a Google Sheet → menu "Extensions → Apps Script".
2. Paste in the `.gs` / `.html` files from the folder's `apps-script/` directory (keep the file names exactly as they are).
3. Replace `YOUR_SPREADSHEET_ID` and `YOUR_..._FOLDER_ID` at the top of the code with your own spreadsheet / folder IDs.
   The ID is the long string after `/d/` in the URL.
4. Secrets (Gemini API key, LINE token) **always go in "Project Settings → Script Properties"**. Do not write them in the code.
5. "Deploy → New deployment → Web app", get the `/exec` URL, and paste it into `DEFAULT_GAS_URL` in the front-end HTML.

## Security settings (required)

- **Set an access code**: for 01 Lab Scheduler, 02 Lab Q&A Knowledge Base and 06 Business Card LINE Bot, add `ACCESS_CODE` under "Project Settings → Script Properties". Without it, the back end refuses all reads and writes. 03 has no access code; when you deploy it, always set "Execute as" to "Me".
- **Keep keys only in Script Properties**. Never write them into the code or the web page HTML; anyone can read the page source.
- **URLs work like keys**: share `/exec` URLs, page URLs and webhook URLs only with the people who need them, and never post them publicly.

## About this public version

This is a public version prepared from the internal version that is actually in use. It has been de-identified:

- Company, hospital/clinic, doctor and staff names have all been replaced with placeholders (for example 「本公司」 "our company", 「範例醫院A」 "Example Hospital A", 「小A」 "Staff A", 「競品A」 "Competitor A")
- Experiment, product and instrument names have all been replaced with generic labels (for example 「實驗1」, 「報告1」, 「產品A」, 「儀器A」), and the internal codes in the code were replaced as well
- Spreadsheet / folder IDs, deployment URLs, emails, phone numbers and accounts have all been changed to `YOUR_...` or example values
- Real schedules, problem records, business card data and customer marketing file names are not included
- The scheduler's front-end login was changed to `admin` / `change-me`. **This is only a demo front-end gate, not a real security mechanism**

How to read the placeholder labels (they appear in Chinese in the code, sample data and demos):

| Label | Meaning |
|---|---|
| 實驗1, 實驗2 … | Experiment 1, Experiment 2 … |
| 報告1 … | Report 1 … |
| 儀器A … | Instrument A … |
| 產品A … | Product A … |
| 競品A … | Competitor A … |

Three more things to know:
- The order of the experiment workflow and the structure of the folder categories were kept, because the tools' logic is built on them. The names are all placeholders, so you cannot tell which tests or products they originally were.
- The 06 business card bot's recognition code (`Code.gs`: card image → text fields → written to the database) is included. The company names and event names in its comments and AI prompt examples were replaced with placeholders.
- The keywords and AI prompts in 03 Knowledge Hub and 05 Drive Shortcut Manager are templates. Wherever they are marked 「換成你自己的」 ("replace with your own"), change them to your own products and domain before use.

Before publishing, the repo was scanned once with [`tools/scan_secrets.py`](tools/scan_secrets.py). You can run it again yourself after changing the code:

```bash
python tools/scan_secrets.py
```

## Author and license

Author: Yu Chuan (Vicky) Wu. Licensed under the [MIT License](LICENSE): free to use, modify and distribute, including commercially, as long as the author and license notice in the license file are kept.
