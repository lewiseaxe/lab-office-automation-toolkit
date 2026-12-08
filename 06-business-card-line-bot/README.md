**English** | [繁體中文](README.zh-TW.md)

# 06 Business Card LINE Bot (名片小幫手, "Business Card Helper")

Take a photo of a business card in LINE and it is recognized automatically and saved to a card database shared by the whole company, so colleagues can find the contact when they need someone or during a handover.

> 🎬 **Watch the video, try it right away**: click the image below for a short intro video (about a minute, in English), or [open the online demo](https://lewiseaxe.github.io/lab-office-automation-toolkit/en/business-card-bot/) (all data is fictional, nothing to install).
>
> [![Intro video](../docs/videos/en/business-card-bot.jpg)](https://lewiseaxe.github.io/lab-office-automation-toolkit/en/#business-card-bot)

**Goal: no contact is lost in a handover.** When someone leaves, the business cards and contact notes stay with the company.

## Features

- **Save cards by photo in LINE**: one card or several at once; two-sided cards are merged automatically; existing contacts are updated rather than duplicated
- **Find people**: search by name, company short name, department, email domain, phone, occasion or tag
- **Contact card**: call, 📍 navigate (the address is cleaned up automatically before being passed to Google Maps), send email, save to contacts, copy details; floor and room number are shown on a separate line
- **Occasions and tags**: set the current occasion (a trade show, a visit), and cards saved afterwards are recorded under it automatically; tags can be added for grouping
- **📝 Notes**: any colleague can add a note such as "has left the company" or "moved to another company", shown right next to the name
- **✏️ Edit details**: edit directly after finding a contact
- **Desktop web page**: batch upload, search, tag filters, notes
- **Rich menu**: 6 buttons at the bottom of the chat (take card photo, choose photo, find people, my saved cards, tags, how to use)
- **Access code check**: an access code must be entered on first use, so outsiders cannot look up card data

## Files

| File | Description |
|---|---|
| `apps-script/Code.gs` | Main recognition script: card image → Gemini recognition into fields, checks whether the person is already in the database, saves to the Contacts tab, search, contact cards (.vcf) |
| `apps-script/appsscript.json` | Apps Script project settings (time zone, web app access, required authorization scopes) |
| `apps-script/LINE.gs` | LINE webhook entry point (`doPost`), command handling, Flex cards |
| `apps-script/Notes.gs` | Contact notes feature (stored in the "ContactNotes" tab) |
| `apps-script/Index.html` | Desktop web page |
| `apps-script/RichMenu.gs` | Creates the LINE rich menu from code (`setupRichMenu()`) |
| `assets/richmenu_2500x1686.jpg` | Rich menu image |
| `tools/make_richmenu_image.py` | Small script that generates the menu image (Pillow) |

> All six `.gs`/`.html` files must go in the **same** Apps Script project (`LINE.gs` calls shared functions in `Code.gs` such as `ss_()` and `prop_()`).
> To see `appsscript.json`, first tick "Show 'appsscript.json' manifest file in editor" in the Apps Script project settings.

## Required Script Properties

| Name | Description |
|---|---|
| `GEMINI_API_KEY` | (Required) Gemini API key; see [the 03 README](../03-knowledge-hub/README.md) for how to get one |
| `LINE_CHANNEL_TOKEN` | Channel access token (long-lived) for the LINE Messaging API |
| `LINE_WEBHOOK_KEY` | A random string of your choice; the webhook URL is written as `.../exec?key=<this string>` |
| `ACCESS_CODE` | (Must be set) The access code colleagues enter on first use; without it, the web page refuses all reads and writes |
| `RICHMENU_IMAGE_ID` | (Only needed when creating the menu from code) the Drive file ID of the menu image |
| `DAILY_LIMIT` | (Optional, default 200) maximum recognitions per day, to protect the free quota |
| `GEMINI_MODEL` | (Optional) the Gemini model to use; the default in the code is used if empty |
| `SHEET_ID` | (Optional) only needed if the script was not opened from the spreadsheet; the spreadsheet ID |
| `TAGS` | (Optional) default tag list, separated by commas or 、 |

`VCF_SECRET` does not need to be set; the script creates it the first time a contact card is generated.

Keep keys and the access code only in Script Properties. Do not write them into the code, and do not show them in tutorial videos or screenshots.

## Security settings (required)

- **Always set `ACCESS_CODE`**: without it, the desktop web page refuses all reads and writes. Share the code only with colleagues.
- **Keep keys (Gemini, LINE) only in Script Properties**. Never write them into the code or `Index.html`.
- **URLs work like keys**: never post the web page URL or the webhook URL with `key=` publicly.
- `setupRichMenu` / `removeRichMenu` only run when the deploying account starts them from the editor; people on the web page cannot call them.

## Installation overview

> Note: the tool's user interface (bot replies, web page, rich menu), the sheet tab contents and the code comments are in Traditional Chinese.

1. Create an official account in LINE Official Account Manager (choose the correct country as the service region) and enable the Messaging API.
2. Deploy the Apps Script as a web app, enter `/exec?key=...` as the Webhook URL in LINE Developers, and turn on "Use webhook".
3. Rich menu: pick one of two options — upload the image from `assets/` manually in OA Manager and set the 6 button actions; or follow the steps at the top of `RichMenu.gs` to create it from code.
4. Replace `@your-bot-id` in `Index.html` with your official account ID.
