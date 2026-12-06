**English** | [繁體中文](README.zh-TW.md)

# 04 Morning Admin Briefing (AI skill)

**An automated assistant that sorts out your email, calendar and to-dos every morning.**

> 🎬 **Watch the video, try it right away**: click the image below for a short intro video (one to two minutes; the demo UI and video text are in Chinese), or [open the online demo](https://lewiseaxe.github.io/lab-office-automation-toolkit/morning-briefing/) (all data is fictional, nothing to install).
>
> [![Intro video](../docs/videos/morning-briefing.jpg)](https://lewiseaxe.github.io/lab-office-automation-toolkit/#morning-briefing)

> **This is an AI workflow example.** There is no code here, only the full instructions and rules given to an AI assistant (Claude).
> The point is how the rules are set: how email is split into 4 categories, what triggers a reminder, and that the AI **may only write drafts and may not send email or change the calendar on its own** (see the 「安全規則」 (safety rules) section of `SKILL.md`, in Chinese).

> Note: `SKILL.md` and the other guides in this folder, including the prompt itself, are written in Traditional Chinese, and the briefing is produced in Traditional Chinese.

## 🎯 What does this Skill do?

- 📧 **Sorts Gmail automatically**: puts new email into 4 categories (needs reply, important documents, time-sensitive, can ignore)
- 📅 **Integrates Google Calendar**: lists today's and tomorrow's events and matches them against events mentioned in email
- ✍️ **Drafts replies**: automatically drafts professional replies for the 5 most important emails
- ✅ **Produces a to-do list**: one table listing the admin items to handle today

## 🚀 Quick start (3 minutes)

### 1. Connect Gmail and Google Calendar
```
Claude Code → Settings → Connectors → Connect Gmail + Google Calendar
```

### 2. Create a scheduled task
```
Claude Code → Scheduled → Create New Task
- Task ID: morning-admin-brief
- Cron: 0 8 * * *  (every day at 8:00 am)
- Prompt: (copy the full prompt from SKILL.md)
```

### 3. Done!
The briefing is produced automatically every day at 8:00 am.

**Detailed steps** → see `QUICKSTART.md` (in Chinese)

## 📂 Files

| File | Purpose |
|------|------|
| **SKILL.md** | Core Skill definition + full prompt + FAQ (in Chinese) |
| **QUICKSTART.md** | 30-second quick install guide (in Chinese) |
| **README.md** | This file |
| **ADVANCED.md** | Advanced settings and customization (in Chinese) |

## 💡 Core features

### Email classification (4 categories)

| Label | Description | Examples |
|------|------|------|
| 🔴 Needs reply | Must be answered personally | Review invitations, collaboration proposals, IRB results |
| 📎 Important documents | Contains important attachments | Contracts, invoices, manuscript drafts |
| 📅 Time-sensitive | Has a deadline | Payment notices, meeting time changes |
| 🗑️ Can ignore | Newsletters, advertising | Counted only, no details listed |

### Reply drafts

The Skill automatically drafts replies for the 5 most important emails:
- **Chinese emails are answered in Traditional Chinese**
- **English emails are answered in English**
- **Drafts only, never sent automatically**

### To-do list

One table so you can quickly see what needs handling today:

```
| Item | Source | Suggested action | Urgency |
|-----|-----|--------|-----|
| Reply to review invitation | Email | Draft a reply | 🔴 High |
| Sign contract | Email attachment | Print and sign | 🟡 Medium |
| Attend 2pm meeting | Calendar | Join on time | 🟢 Low |
```

## 🎛️ Supported modes

### 1. Automatic schedule (recommended)
- ✅ Runs at a fixed time every day (for example 8:00 am)
- ✅ No manual intervention needed
- ✅ Asks for authorization on the first run, automatic afterwards

### 2. Manual run
- ✅ Press "Run Now" at any time to produce a briefing immediately
- ✅ For ad-hoc checks or testing

## 🔒 Privacy and security

- ✅ **Read and draft only**: cannot send or delete email, or change the calendar
- ✅ **No third-party forwarding**: content is processed by Claude through your own connectors; the skill sends nothing anywhere else
- ✅ **Can be turned off at any time**: delete the scheduled task to stop it

## ❓ FAQ

**Q: How often is the briefing produced?**
> A: According to the schedule you set. The default is every day at 8:00 am. You can change the time yourself.

**Q: Will it send email automatically?**
> A: No. It only drafts; you decide whether to send.

**Q: Which languages are supported?**
> A: Currently Traditional Chinese. Replies to English emails are drafted in English.

**Q: Can I change the classification criteria?**
> A: Yes. Edit the scheduled task's Prompt and modify the 「分類整理」 (classification) section.

**Q: Can the briefing be sent to Slack or email?**
> A: Not at the moment. You can copy and paste it manually into Slack, Word or other tools.

**More FAQ** → see `SKILL.md` (in Chinese)

## 🔧 Advanced settings

### Change the run time
Edit the Cron Expression:
- `0 7 * * *` → 7:00 am
- `0 14 * * *` → 2:00 pm
- `0 8 * * 1-5` → weekdays only

### Change the number of reply drafts
In the Prompt, edit 「最多 5 封」 ("at most 5 emails") → change it to the number you want

### Add a new email category
Edit the 「分類整理」 (classification) section and add a new category (for example 「🎯 客戶相關」 "Customer-related")

**See `ADVANCED.md` for details** (in Chinese)

## 📊 Workflow

```
Every day at 8:00
   ↓
Gmail Connector fetches email from the last 24 hours
   ↓
Google Calendar Connector fetches today's / tomorrow's events
   ↓
AI analyzes + classifies + drafts replies
   ↓
Produces a Markdown briefing
   ↓
You read the briefing and decide which emails to reply to ✅
```

## 🎓 Use cases

| Occupation | Scenario |
|------|------|
| 🎓 Academics / professors | Sorting student email, review invitations, meeting notices |
| 🏥 Healthcare professionals | Tracking patient-related email, research collaboration invitations, admin notices |
| 💼 Business owners | Quickly catching important customer email and meetings |
| 👨‍💼 Managers | Sorting team email, meeting times, deadlines |
| 📱 Journalists / editors | Tracking submissions, editorial comments, publication deadlines |

## 🐛 Troubleshooting

**The briefing is empty**
- → Check whether there is any new email (the Skill reads email from the last 24 hours plus unread email, up to 50)
- → Check whether the Gmail connector is connected

**"Connector not connected" appears**
- → Go to Settings → Connectors and connect Gmail and Calendar

**The first run is slow**
- → This is normal. The first run shows tool authorization prompts; later runs are faster

**Email is classified incorrectly**
- → The AI's judgment is sometimes imperfect; check the email manually to confirm

## 📝 Version

**v1.0 (2026-07-23)**
- ✨ First version, including Gmail + Calendar integration, email classification and reply drafting

## 📄 License

MIT, see the [LICENSE](../LICENSE) in the repository root.

---

## 📖 More information

- **Quick start** → `QUICKSTART.md` (30-second quick install; in Chinese)
- **Full documentation** → `SKILL.md` (features, prompt, advanced settings, FAQ; in Chinese)
- **Advanced settings** → `ADVANCED.md` (customization guide; in Chinese)

---

**Ready?** Open `QUICKSTART.md` to start the 30-second quick install.

Enjoy a clean briefing produced automatically every morning! ☕ 📧 ✅
