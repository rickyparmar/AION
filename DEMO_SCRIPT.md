# Telegram Resume Screener — Live Demo Script

**Category:** HR (`$0.00` Free Stack: Telegram + Groq Free Tier + ngrok)  
**Privacy Guarantee:** Resume files are downloaded via Telegram `getFile` (or loaded in Browser Test Mode) strictly into memory (`Buffer` / `Uint8Array`), parsed with `pdfjs-dist` / `officeparser`, and redacted from persisted database logs (`workflow_runs` and `consumer_run_logs`). No candidate resume text is ever saved to disk or database.

---

## 1. Setup With ngrok & Telegram (One-Time Before Viva)

1. Start the Next.js server:
   ```bash
   npm run dev
   ```
2. Start ngrok pointing to port `3000`:
   ```bash
   ngrok http 3000
   ```
3. Copy your HTTPS ngrok URL (e.g. `https://xxxx.ngrok-free.dev`) and set `NEXT_PUBLIC_APP_URL` in `.env.local` (restart `npm run dev` if changed).
4. In AION:
   - Go to **Marketplace → Filter by `HR` → `Telegram Resume Screener`** and deploy it for **Free ($0)**, OR open **`/builder`** and click **`📄 Telegram Resume Screener`** in **Templates** (or import `workflows/telegram-resume-screener.json`).
   - In your deployed instance **Integrations** tab (or on the Telegram nodes), paste your **Telegram Bot Token** from `@BotFather`.
   - Click **Sync Bot Webhook** (or run in browser/PowerShell):
     ```text
     https://api.telegram.org/bot<YOUR_BOT_TOKEN>/setWebhook?url=https://<YOUR_NGROK_DOMAIN>/api/webhooks/instance/<INSTANCE_ID>
     ```
5. *(Optional)* Click **`AI Resume Analyst`** to edit **`Job Description (Configurable)`** or click **`Score >= 70?`** to change the shortlist threshold (`70`).

---

## 2. Three Live Test Scenarios

### Case (a): Strong Candidate Resume → `SHORTLIST`
- **Action:** Send a text-based PDF or DOCX containing:
  > *"Rohan Mehta — Junior Full-Stack Developer (2 years experience). Skills: React, TypeScript, Node.js, PostgreSQL (SQL), Git, REST APIs, Agile teamwork and clear communication. Built full-stack TypeScript web apps and REST services."*
- *(Builder quick test without Telegram: click `Extract Resume Text`, click `Test PDF / DOCX in Memory` or paste the text into `Optional Test Text`, then click `Run`.)*
- **Expected Execution Path:**
  1. `Extract Resume Text` → `hasText: true`
  2. `Readable Resume Text?` (`If/Else`) → **`TRUE`**
  3. `AI Resume Analyst` (Groq `qwen/qwen3.8-27b`) → valid JSON `{ score >= 70, matched_skills, missing_skills, years_experience, summary }`
  4. `Score >= 70?` (`If/Else`) → **`TRUE`**
  5. `Reply: SHORTLIST` → Telegram reply to the exact `chat_id`:
     ```text
     Candidate Score: 88/100 ✅ SHORTLISTED
     Matched: React, TypeScript, Node.js, SQL, Git, REST APIs, good communication
     Missing: None
     Summary: Candidate demonstrates 2 years of relevant full-stack experience matching all core requirements. Strong proficiency in React, TypeScript, Node.js, SQL, Git, and REST APIs.
     ```

---

### Case (b): Weak or Unrelated Resume → `REJECT`
- **Action:** Send a text-based PDF or DOCX for an unrelated role:
  > *"Priya Nair — Pastry Chef & Bakery Supervisor (4 years experience). Skills: Artisan baking, cake decorating, kitchen inventory, food safety, pastry prep."*
- **Expected Execution Path:**
  1. `Extract Resume Text` → `hasText: true`
  2. `Readable Resume Text?` → **`TRUE`**
  3. `AI Resume Analyst` → valid JSON with low `score` (typically `0–20`)
  4. `Score >= 70?` → **`FALSE`**
  5. `Reply: REJECT` → Telegram reply:
     ```text
     Candidate Score: 8/100 ❌ REJECTED
     Matched: good communication
     Missing: React, TypeScript, Node.js, SQL, Git, REST APIs
     Summary: Candidate background is in culinary arts and bakery operations with no software development experience. Does not meet the technical requirements for Junior Full-Stack Developer.
     ```

---

### Case (c): Scanned Image PDF or Empty File → Unreadable Branch
- **Action:** Send a scanned image-only PDF (zero selectable text) or an empty `.pdf` / `.txt` file.
- **Expected Execution Path:**
  1. `Extract Resume Text` → `hasText: false`, `extractionFailed: true`
  2. `Readable Resume Text?` → **`FALSE`** (the AI Analyst, Retry, and Score branches are **pruned/skipped** — zero wasted LLM calls!)
  3. `Reply: Unreadable File` → Immediate Telegram reply:
     ```text
     I couldn't read this file. Please send a text-based PDF or DOCX.
     ```

---

## 3. Resilience & Privacy Highlights for Examiner Q&A
- **Retry on Invalid JSON:** `AI Resume Analyst` connects to **`Retry Invalid JSON`** (`maxAttempts: 2, delay: 2s`). If the LLM returns malformed JSON or misses required fields, it throws and automatically retries after 2 seconds before scoring.
- **Zero Persistence of Resumes:** Downloaded Telegram attachments stay in a Node.js `Buffer` in memory during the request only; `Extract Resume Text` outputs `_redactFromPersistedLogs: true` and `skipMemory: true` disables `workflow_memory`, so database logs never store candidate resumes.
