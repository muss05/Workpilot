# WorkPilot: AI Work Assistant for Developers

[![Next.js](https://img.shields.io/badge/Next.js-16.3-black?logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/TailwindCSS-v4-38bdf8?logo=tailwind-css)](https://tailwindcss.com/)

**[Live demo](https://work-pilot-65l6.vercel.app)** (runs on sample data, no sign-in needed)

WorkPilot brings a developer's GitHub, Jira and calendar information into one place. It prepares a morning brief, drafts Jira time logs from pull requests, and shows a release readiness check. It prepares work for you to review; it does not act on its own.

---

## What it does

- **Morning brief**: yesterday's work, today's priorities, blockers and suggested actions, each with a "Why?" panel that shows the evidence.
- **Time logs**: drafts Jira worklogs from your pull requests. You check a draft, then log it with one click.
- **Commitments**: a list of promises made in meetings, with a confidence score and supporting evidence.
- **Release readiness**: tickets, pull requests, tests and security notes, with a result of `READY`, `READY_WITH_REVIEW` or `BLOCKED`.
- **Approvals**: edit, approve or reject each prepared action. Every decision goes on an activity timeline.

---

## How the agent works

WorkPilot uses **fixed plans**. The goal picks a plan, and the plan lists which tools run and in what order. The language model does not choose tools or change the plan.

```text
Goal (morning brief, time logs, release check, commitments)
 ↓
Fixed plan for that goal
 ↓
Run the plan's tools in order, saving each result to the timeline
 ↓
Summarise the results with OpenAI or Claude
(or preset text when no API key is set or the call fails)
 ↓
Show suggestions and drafts for a person to review
```

**Why fixed plans?** The steps for these jobs are known in advance. A fixed plan is predictable and easy to test, cannot loop, and cannot pick an unsafe tool. The model is used where it helps most: turning results into readable text.

There are 9 tools, all behind one typed interface: GitHub, Jira, time logs, calendar, email, memory, commitments, release analysis and actions. Each plan uses only the ones it needs.

---

## Live data and sample data

The app runs on sample data by default. All names, tickets and pull requests in it are made up.

| Area | With your own credentials | Without |
|---|---|---|
| GitHub pull requests | Live | Sample |
| Jira tickets and worklogs | Live, including adding a worklog | Sample |
| Time log drafts | Built from your live pull requests, with preset durations | Sample |
| Agent's written summary | OpenAI or Claude | Preset text |
| Calendar, email, commitments | Sample | Sample |
| Morning brief, suggested actions, release check | Mostly sample | Sample |

---

## Current limits

- **Approving a message does not send it.** The decision is recorded, but Slack and email are not connected.
- **Memory is temporary.** It is held in the server's memory and resets when the server restarts.
- **The demo week is fixed.** The timesheet shows 28 September to 2 October 2026.
- **There is no sign-in.** Do not add real credentials to a public deployment.

---

## Safety choices

- Nothing is sent or logged without a person clicking to do it.
- Most API request bodies are checked with Zod.
- If a model call fails, the app shows preset text instead of an error.

---

## Tech stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Zod, Lucide icons, Vercel (with a scheduled weekday run).

---

## Run it locally

You need Node.js 20.9 or later.

```bash
git clone https://github.com/muss05/Workpilot.git
cd Workpilot
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

To use live services, connect GitHub and Jira on the Integrations page, or create a `.env.local` file. Every value is optional:

```bash
# openai or anthropic. Leave empty for preset text
AI_PROVIDER=
OPENAI_API_KEY=
ANTHROPIC_API_KEY=

GITHUB_ACCESS_TOKEN=

JIRA_DOMAIN=
JIRA_EMAIL=
JIRA_API_TOKEN=

# Protects the scheduled morning run
CRON_SECRET=
```

---

## Next steps

- Let the model choose tools, with a step limit, timeouts and checks for repeated calls.
- Store memory in a database.
- Connect a real calendar, and send approved messages to Slack.
- Add sign-in, so each person uses their own accounts.
- Add automated tests.
