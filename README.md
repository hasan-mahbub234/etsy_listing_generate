# ListMagic Ai Listing Optimizer

Students paste their researched keywords (with search volume), upload one product photo and optionally add extra information. The tool writes a full Etsy listing (title, 13 tags and description) using your course method, then checks it automatically before showing it.

Everything (the page and the server code) lives in this one Next.js project, so the whole thing deploys to Vercel in one go.

---

## 1. What is where

| You want to change... | Edit this file |
|---|---|
| Writing rules (title, tags, description) | `prompts/system_prompt.txt` |
| Example listings the AI learns from | `prompts/examples.json` |
| Model, effort, max tokens, retries, limits, rate limit, photo required | `config/settings.js` |
| "Watch Training" card (picture, text, button link) | `config/settings.js` > `training` (picture: `public/training-banner.jpg`) |
| Brand colors | the top of `src/app/globals.css` (`--lm-...` variables) |
| Logo | replace `public/logo.svg` (or add `public/logo.png` and set `brand.logoPath` in `config/settings.js`) |
| Error messages shown to students | `src/server/messages.js` |

Other folders, for reference:

- `src/app/` the page and the API endpoint (`src/app/api/generate/route.js`)
- `src/components/` the visual parts of the page
- `src/server/` server-only code: Claude call, automatic checks, tag repair, rate limit, MongoDB
- `src/lib/` small helpers shared by page and server

After editing `prompts/examples.json`, run `npm run check:examples`. It confirms each example still passes the same checks the tool uses (title length, exact keywords, 13 valid tags, every keyword in the description).

### Brand colors used

Taken from the ListMagic logo (`public/logo.png`). All colors live at the top of `src/app/globals.css`:

| Variable | Value | Used for |
|---|---|---|
| `--lm-indigo` / `--lm-violet` | `#2f4bb0` to `#9a5fe0` | "LISTMAGIC" gradient: step numbers, copy buttons, highlights |
| `--lm-orange` / `--lm-orange-2` | `#f05a00` / `#ff8a1f` | "Etsy Ranker." orange: Generate and Log in buttons, "page 1" |
| `--lm-hero-1/2/3` | `#141846`, `#2a2a86`, `#5b36b8` | deep indigo-violet hero band at the top |
| `--lm-bg` | `#f5f3fc` | page background |
| `--lm-ink` / `--lm-muted` | `#161339` / `#55527a` | headings / body text |

To change the logo, replace `public/logo.png` (a wide PNG with a transparent background works best) or set `brand.logoPath` in `config/settings.js`.

---|---|---|
| `--lm-bg` | `#160a2e` | page background |
| `--lm-header` | `#1d0d3d` | header bar |
| `--lm-panel` | `#2a1458` | instruction banner |
| `--lm-card` | `#311966` | cards |
| `--lm-input` | `#3a1f78` | text boxes |
| `--lm-border` | `#523193` | borders |
| `--lm-accent` / `--lm-accent-2` | `#ff7a1a` to `#ffc53d` | button gradient and highlights |
| `--lm-muted` | `#cdbff0` | body text |

---

## 2. Run it on your computer (optional)

1. Install Node.js 20.9 or newer from nodejs.org.
2. Open a terminal in this folder and run `npm install`.
3. Your `.env` file is already in place. The tool reads `CLAUDE_AI_API_KEY` and `MONGODB` from it (see `.env.example` for all options).
4. Optional: `npm run test:generate` makes one real listing in the terminal to confirm your Claude key works (costs less than one cent).
5. Run `npm run dev` and open http://localhost:3000

---

## 3. Deploy to Vercel (step by step)

1. Create a free account at https://github.com and upload this folder as a new **private** repository. The `.env` file is excluded on purpose, so your keys are never uploaded.
2. Create a free account at https://vercel.com and choose **Add New > Project**, then pick your repository.
3. Before clicking Deploy, open **Environment Variables** and add:
   - `CLAUDE_AI_API_KEY` = your Claude API key (required). Create it at https://platform.claude.com > API keys.
   - `MONGODB` = your MongoDB connection string (recommended, used for the rate limit)
   - `EMBED_ALLOWED_DOMAINS` = optional, see step 5 below
4. Click **Deploy**. After about a minute you get an address such as `https://listmagic-tool.vercel.app`. Open it to test.
5. (Optional, after it works) Set `EMBED_ALLOWED_DOMAINS` to your course address so only your course can show the tool in a frame, for example `https://*.systeme.io https://yourcourse.com`. Then go to **Deployments** and click **Redeploy**.

Every time you change a file and push it to GitHub, Vercel redeploys automatically.

### MongoDB note
If you use MongoDB Atlas, open **Network Access** and allow `0.0.0.0/0`, because Vercel servers do not have fixed addresses. Add a database name to your connection string (for example `...mongodb.net/listmagic`), otherwise MongoDB uses one called `test`. The tool only stores short-lived rate-limit counters with a one-way hash of the visitor's IP. They delete themselves within 2 hours. If MongoDB is unreachable, the tool keeps working with a simpler built-in limit.

### Systeme.io API key (student access)
Add `SYSTEM_IO_API_KEY` in Vercel too. The server uses it to check student emails (see section 5b). It never reaches the browser.

---

## 4. Add the tool to your Systeme.io lecture page

In the lecture editor, add a **Custom code / Raw HTML** block and paste this. Replace both `YOUR-APP.vercel.app` parts with your Vercel address:

```html
<iframe id="listmagic-tool" src="https://YOUR-APP.vercel.app"
  style="width:100%;border:0;min-height:1000px;display:block;"
  scrolling="no" allow="clipboard-write" title="ListMagic Ai Listing Optimizer"></iframe>
<script>
  (function () {
    var TOOL = "https://YOUR-APP.vercel.app";
    var frame = document.getElementById("listmagic-tool");
    window.addEventListener("message", function (e) {
      if (e.origin !== TOOL || !e.data) return;
      if (e.data.type === "listmagic:height") frame.style.height = e.data.height + "px";
      if (e.data.type === "listmagic:scroll") {
        var top = frame.getBoundingClientRect().top + window.scrollY + e.data.top - 16;
        window.scrollTo({ top: top, behavior: "smooth" });
      }
    });
  })();
</script>
```

What this does:
- The frame grows and shrinks with the content, so students never see a second scrollbar.
- When the listing is ready, the lecture page scrolls down to the results.
- `allow="clipboard-write"` makes the Copy buttons work inside the frame. A fallback copy method is also built in.

If your Systeme.io plan only allows a plain iframe (no script), the tool still works. Set a fixed height such as `min-height:2600px`.

---

## 5. Protect your Claude budget (important)

There are no logins or per-student limits, so anyone who learns the tool's address could use it. These protections are built in:

1. **API key on the server only.** It is never in the page code.
2. **Speed limit (anti-bot):** 8 listings per minute and 80 per hour per logged-in student by default (counted per student email, not per IP, so students sharing a network or mobile carrier never affect each other) (`rateLimit` in `config/settings.js`). Normal students never reach it. Scripts do.
3. **Input limits:** keywords (3,000 characters, 40 keywords), extra information (1,500 characters), photo (shrunk in the browser, max 3 MB on the server).
4. **Light origin check:** the API only answers requests sent from the tool's own page. A determined person can fake this, so it is a light barrier, not real security.
5. **Unlisted address:** the page tells search engines not to index it. Only share it on the lecture page.

**Your main safety net is a Claude spending limit. Set it up now:**

1. Go to https://platform.claude.com and log in.
2. Open **Settings > Limits**. Set a monthly **spend limit**, for example $20. Requests stop when it is reached.
3. On the same page (or under **Billing**), add an **email alert** at a lower amount, for example $10, so you get a warning first.
4. Optional: create a separate **Workspace** just for this tool and make the API key inside it, so its spending is tracked and limited separately.

(Menu names in the Claude Console change from time to time; look for "Limits" and "Spend".)

For a sense of cost: one listing with claude-haiku-5-5 at `effort: "low"` takes about 8 to 15 seconds and costs around $0.001 to $0.004. Raising `effort` to `"medium"` makes the AI think longer: roughly 3 to 5 times the cost and time. The rules and examples are cached between students, which makes repeat requests cheaper.

**If misuse ever appears:** the simplest next step that needs no per-student setup is a single shared password that every student types once. You change it whenever it leaks. Ask your developer (or Claude) to add a `TOOL_PASSWORD` check to `src/app/api/generate/route.js`.

---

## 5b. Student login (email only, enrolled students only)

The tool opens with a **Student login** screen: one email box, no password.

**The student database (MongoDB, collection `students`)** holds one record per student: email, name, Systeme.io contact ID, course(s), active or not, date added, number of logins, last login, number of listings generated, last generation. It fills itself:
- **Every day at 03:00 UTC** Vercel runs `/api/cron/sync-students` (set in `vercel.json`). It copies every enrollment of your course from Systeme.io and marks removed or deactivated students as inactive (their record is kept).
- **A new buyer** who logs in before the next sync is checked live with Systeme.io and saved immediately, so nobody waits for the sync.
- **Right now:** `npm run students:sync` runs the same sync from your computer, and `npm run students:list` shows everyone saved.

**Login flow**
1. The student types their email. The server looks it up in MongoDB.
2. Found and active: logged in. The record is re-confirmed with Systeme.io once it is older than 24 hours (`access.recheckHours`).
3. Not found: checked live with Systeme.io. Enrolled: saved and logged in. Not enrolled: "We couldn't find an active course enrollment for this email."
4. The browser stays logged in for 24 hours (`access.sessionHours`), then quietly logs in again with the saved email. "Log out" switches to another email.
5. Every generation checks the login pass and that the student is still active in the database, so a removed student is blocked immediately.

**No daily limit:** logged-in students can generate as many listings as they want. Only the per-minute and per-hour protection against bots applies (`rateLimit` in `config/settings.js`).

**Safety nets:** if Systeme.io is down, students already saved as active can still log in. If MongoDB is down, the login falls back to a live Systeme.io check.

**Setup on Vercel:** add `SYSTEM_IO_API_KEY`, `MONGODB` (your real Atlas string) and `CRON_SECRET` (any long random text) as environment variables. In MongoDB Atlas > Network Access, allow `0.0.0.0/0`.

Settings in `config/settings.js` > `access`:
- `courseIds`: `["678507"]` (THE LISTMAGIC RANKING SYSTEM). Add more IDs if other courses should unlock the tool. Empty `[]` = any course. `npm run systeme:courses` lists your IDs.
- `enabled: false` turns the login off (anyone with the page can use the tool).
- `verifyPerMinute` / `verifyPerHour`: login attempts allowed per visitor, so nobody can test thousands of emails.

Note: anyone who knows a real student's email could log in as them. A passwordless email check cannot prevent this. It does keep out everyone who has not bought the course.

---

## 6. How a listing is made and checked

1. The page parses the keywords. It accepts formats like `keyword - 516`, `keyword, 2,245`, `keyword (266 searches)`, tab-separated spreadsheet copies, or several keywords per line separated by commas.
2. The server sends the rules, the example listings, the keywords, the extra information (marked as data, never instructions) and the photo to Claude (`claude-haiku-5-5`). The AI chooses the title keywords and their roles, marks which keywords are broad, ranks the other keywords by relevance for the tags, and writes the description.
3. Automatic checks. Serious problems (a title keyword that isn't exactly one of the student's keywords, a missing or very short description, most keywords missing) are sent back to the AI for a rewrite, up to 2 times (`ai.maxRetries`).
4. If a few keywords are still missing from the description, one small fast call writes a natural sentence for each, and they are added before the PERFECT FOR block. This avoids slow full rewrites.
5. The server finishes the listing with code, so these rules are always met:
   - **Title:** the student's exact keywords, joined with commas, in Title Case, **134 to 140 characters** (140 preferred, then 138, 136, 134) with **at least one broad keyword** whenever the student gave one. If the AI's choice is too short, too long or has no broad keyword, the server tries every combination of whole keywords (the AI's picks plus the most relevant other keywords) and keeps the best. Keywords are never cut or changed. If the student's keywords simply cannot reach 134 characters, the title is shown with a clear "TITLE NOT COMPLETE" warning asking for more keywords, instead of padding it with filler.
   - **Tags:** your breaking strategy. Title keywords first, then the AI's relevance order. A keyword of 20 characters or fewer stays one whole tag. Longer keywords are split in word order, re-using shared tails ("Family Birthstone Necklace" only adds "Family" when "Birthstone Necklace" exists). Exactly 13 tags, no duplicates, no invented words. With your course example this gives exactly the course's tags.
   - **Description:** the first line is set to the exact title, markdown symbols are removed, and the AI-disclosure sentence is added or removed to match the toggle.
6. The student sees warnings for any `[PLACEHOLDER]` to fill in, any keyword still missing, or fewer than 13 tags when their keywords cannot make 13 without inventing new ones.

The server log shows each step, for example `[generate] adding 3 missing keyword(s): ...`. The line `[rate-limit] MongoDB unavailable, using memory` means the `MONGODB` value in `.env` is not a working connection string (see the MongoDB note above). The tool still works.

### Points worth knowing
- **Exact title wording is set by the server.** The AI picks which keywords go in which role. The server writes them exactly as the student typed them, so a keyword can never be changed.
- **Title Case** keeps small words (for, and, with, of...) lowercase unless they come first, e.g. `Family Name Necklace for Mom`. Curly apostrophes are turned into straight ones (`Mother's`) so Etsy accepts them.
- **Fewer than 13 tags** only happens when the student gives too few keywords. Inventing tags would break your rule, so the tool asks for more keywords instead.
- **Sentences in the keywords box** (for example a pasted product description) are blocked with a clear message, because every keyword is used word for word in the title and tags.
- **Example listings** in `prompts/examples.json` were written from scratch for this tool, so the AI does not copy other sellers' text. The jewelry example uses your course's worked example. Examples cannot include a real photo, so each one has a short text note describing it.
- The design preview step from Section 2.9 was combined with the full build, because you asked for the complete project in one go. Change any colors in `globals.css`.
