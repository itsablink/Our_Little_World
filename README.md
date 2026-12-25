# Our Little World 💌

A private, dynamic memory world and relationship quiz gate built with **Next.js 14 (App Router)**, **Neon PostgreSQL**, **Google Drive API**, and **Vercel Blob** — styled in a pink · cream · lavender glassmorphic theme.

---

## High-Level Architecture

```mermaid
flowchart LR
  User["Browser / Phone"] --> MW["middleware.js<br/>(Session + Gate Cookie)"]
  MW -->|/login| Login["/login"]
  MW -->|/challenge| Gate["/challenge<br/>(3-question gate)"]
  MW -->|/home, /photos, /quiz, /diary, /letters| Pages["Protected App Pages"]

  Pages --> API["Next.js API Routes<br/>(/api/** + requireAuth)"]
  API --> Neon["Neon PostgreSQL<br/>(Metadata, Quiz, Diary,<br/>Messages, Year Chapters)"]
  API --> Drive["Google Drive API<br/>(Service Account:<br/>Photos, Videos, Letters, Folders)"]
  API --> Blob["Vercel Blob<br/>(Message screenshots)"]

  Seed["data/*.json<br/>(Initial seed files)"] -.->|Auto-seeds empty tables| Neon
```

### Strict Media Safety Policy (No Delete)
* **Allowed on media (photos, videos, albums, letters, year covers):** Upload, create, and edit metadata/labels/year-mapping.
* **Strictly disallowed:** Deleting photos, videos, albums, letters, or Drive folders. There are **no `DELETE` endpoints** and **no delete UI buttons** for media anywhere in the app.
* **Exception:** Diary entries and curated Message memories support delete with a confirmation dialog (`ConfirmDialog.jsx`).

---

## Complete Folder Structure

```text
.
├── .env.example                 # Required environment variable names (no secrets)
├── .env.local                   # Local secrets (gitignored — NEVER commit)
├── middleware.js                # Protects all non-API routes via session + gate cookies
├── package.json                 # Next 14, React 18, @neondatabase/serverless, @vercel/blob, googleapis
│
├── app/
│   ├── layout.jsx               # Root layout wrapped with TabAuthGuard
│   ├── page.jsx                 # Entry redirect (/login → /challenge → /home)
│   ├── globals.css              # Pink · cream · lavender glass theme styles
│   ├── login/page.jsx           # Login screen (glass card, pixel hearts, cat illustration)
│   ├── challenge/page.jsx       # 3-question memory gate
│   ├── home/page.jsx            # Main hub: Categories, Year Chapters, Today in Our Story
│   ├── quiz/page.jsx            # 5+ level quiz game + Manage Quiz tab
│   ├── diary/page.jsx           # Diary CRUD (newest-first, Neon DB)
│   ├── letters/page.jsx         # Handwritten Letters (Drive) + Messages (Blob/DB)
│   ├── photos/
│   │   ├── category/[id]/page.jsx   # Category view (e.g. Trips, Birthdays, Dates)
│   │   └── year/[year]/page.jsx     # Year Wise view (e.g. 2023, 2024, 2025, 2026, 2027)
│   └── api/
│       ├── auth/                # POST login, gate, logout
│       ├── diary/route.js       # GET, POST, PUT, DELETE (auth-protected)
│       ├── messages/            # GET, POST, PUT, DELETE + /upload (auth-protected)
│       ├── drive/               # NO DELETE endpoints
│       │   ├── files/route.js       # GET: list files in validated Drive folder
│       │   ├── folders/route.js     # POST: create `<Name> (<Year>)` folder in Drive + DB
│       │   ├── upload/route.js      # POST: upload photo/video/letter to Drive
│       │   └── metadata/route.js    # PATCH: update display metadata in DB
│       ├── years/route.js       # GET, POST, PATCH year chapters & covers (NO DELETE)
│       ├── events/route.js      # GET, POST, PATCH albums/events & year mapping (NO DELETE)
│       ├── letters/route.js     # GET, POST, PATCH handwritten letters metadata (NO DELETE)
│       └── quiz/route.js        # GET, POST, PATCH levels & questions
│
├── components/
│   ├── LoginCard.jsx            # Login form + sets olw_tab_auth
│   ├── ChallengeFlow.jsx        # 3-question gate flow
│   ├── TabAuthGuard.jsx         # Per-tab sessionStorage guard
│   ├── SiteNav.jsx              # Persistent nav (Photos · Quiz · Diary · Letters)
│   ├── LogoutLink.jsx           # Logout button
│   ├── YearCard.jsx             # Year chapter card + Edit Cover (year-only photo picker)
│   ├── EventCard.jsx            # Category card on /home
│   ├── CategoryEventTree.jsx    # Nested category/event tree + Upload Photo/Video modal
│   ├── TodayInOurStory.jsx      # Random uniform pick across events, diary, letters, messages
│   ├── QuizGame.jsx             # Play mode + Manage Quiz (add/rename levels, CRUD questions)
│   ├── QuestionCard.jsx         # Single quiz question UI
│   ├── Diary*.jsx               # DiarySection, DiaryEntryCard, DiaryEntryForm, DiaryEntryView
│   ├── LettersSection.jsx       # Handwritten Letters + Messages tabs
│   ├── LetterCard.jsx / LetterViewer.jsx   # Letter cards + lightbox viewer (prev/next)
│   ├── MessageMemoryCard.jsx / MessageUpload.jsx / MessageViewer.jsx
│   ├── ConfirmDialog.jsx        # Confirmation modal
│   ├── GlassButton.jsx / FloatingHearts.jsx / MotionBackground.jsx / CatIllustration.jsx
│
├── data/                        # Static seed files (used once to populate empty Neon tables)
│   ├── albums.json              # Seeded year chapters (2023–2026)
│   ├── events.json              # Seeded 5 categories & Drive event tree
│   ├── questions.json           # Seeded 50 quiz questions (5 levels × 10)
│   ├── letters.json             # Seeded handwritten letters (empty by default)
│   ├── diary.json               # Fallback/seed diary entries
│   └── driveRoot.json           # Root Google Drive folder URLs (root, photos, letters)
│
├── lib/
│   ├── session.js               # Cookie helpers + requireAuth() API guard
│   ├── db.js                    # Neon PostgreSQL connection pool
│   ├── driveClient.js           # Google Drive Service Account SDK client (server-only)
│   ├── yearParser.js            # extractYearFromName() regex helper for `(YYYY)` folders
│   ├── photoIndex.js            # Pure tree helpers: category view ↔ year-wise view
│   ├── questionBank.js          # Quiz sampling & shuffling helpers
│   ├── checkAnswer.js           # Answer validation helper
│   ├── diaryStore.js            # Client fetch wrapper for /api/diary
│   ├── messageStore.js          # Client fetch wrapper for /api/messages
│   └── db/
│       ├── diaryService.js      # Neon table: diary entries
│       ├── messageService.js    # Neon table: message memories
│       ├── yearService.js       # Neon table: year_chapters
│       ├── eventService.js      # Neon table: event_entries
│       ├── letterService.js     # Neon table: handwritten_letters
│       └── quizService.js       # Neon tables: quiz_levels & quiz_questions
│
└── public/
    └── cat.webp                 # Idle cat illustration
```

---

## How Data Is Collected & Segmented into Year Books

### 1. Google Drive Naming Pattern
Your Drive follows a two-level structure under `OUR LITTLE WORLD > PHOTOS`:

```text
OUR LITTLE WORLD/
├── PHOTOS/                         # GOOGLE_DRIVE_ROOT_FOLDER_ID
│   ├── Birthdays/
│   │   └── Neha's bday/
│   │       └── Finally Legal Now (2023)
│   ├── College/
│   ├── Dates/
│   │   ├── 2nd year anni (2024)
│   │   ├── Book Fest (2023)
│   │   ├── Christmas - Dec (2025)
│   │   ├── Christmas (2024)
│   │   └── In the memories of...   # Undated → manually assignable in UI
│   ├── Random Special's/
│   └── Trips/
│       └── College Trip (2024)
└── LETTERS/                        # GOOGLE_DRIVE_LETTERS_FOLDER_ID
```

### 2. Single Source of Truth → Two Views
Every album/event is stored **once** in `event_entries` (seeded from `data/events.json`) and rendered two ways via `lib/photoIndex.js`:

```mermaid
flowchart TD
  Form["+ New Album / Event Modal<br/>Separate fields: Name + Year + Category"] --> API["POST /api/drive/folders"]
  API -->|"Auto-formats as:<br/>'Name (YYYY)'"| Drive["Google Drive Folder<br/>Created inside Category"]
  API --> DB["Neon: event_entries<br/>(label, year, category_id, drive_url)"]

  Existing["Existing Drive Folders<br/>e.g. 'Book Fest (2023)'"] --> Parser["lib/yearParser.js<br/>regex: /\\(((?:19|20)\\d{2})\\)/"]
  Parser --> DB

  DB --> CatView["Category View<br/>/photos/category/[id]<br/>Shows tree by Category"]
  DB --> YearView["Year Wise View<br/>/photos/year/[year]<br/>Regroups same events by Year"]
```

* **Automatic `(YYYY)` parsing:** `extractYearFromName(folderName)` reads the 4-digit year in parentheses (e.g., `Magnolia (2024)` → `2024`).
* **Separate Name + Year inputs:** When creating a new album from the UI, users type the **Name** and choose/enter the **Year** separately. The backend automatically saves the Drive folder as `<Name> (<Year>)` so Drive stays consistent.
* **Undated folders:** Folders without `(YYYY)` (like `In the memories of...`) are never dropped — they can be manually mapped to a year in the UI (`PATCH /api/events`).

### 3. Year Chapters (`Every year, another chapter`)
* Stored in Neon table `year_chapters` (auto-seeded from `data/albums.json` with `2023`, `2024`, `2025`, `2026`).
* **Adding a new year:** Click **+ Add New Year** on `/home` to create chapters like `2027` with a custom subtitle.
* **Editing a year cover:** Every year card (including `2023`–`2026`) has an **Edit Cover** modal that loads **only photos from events mapped to that specific year** (no device file upload on cover edits). Selected Drive file IDs render via `https://lh3.googleusercontent.com/d/<fileId>`.

---

## Neon PostgreSQL Tables

| Table | Purpose | Seeded From | Delete Allowed? |
| :--- | :--- | :--- | :--- |
| `year_chapters` | Year cards (`2023`–`2026`+), tagline, cover image | `data/albums.json` | No |
| `event_entries` | Albums/events with category, optional group, year, Drive URL | `data/events.json` | No |
| `handwritten_letters` | Individual letter cards + lightbox metadata | `data/letters.json` | No |
| `quiz_levels` | Quiz level numbers and editable names | Default Levels 1–5 | No |
| `quiz_questions` | Questions, options (JSONB), answer, level mapping, responses | `data/questions.json` | No |
| `diary_entries` | Personal diary entries (newest-first) | `data/diary.json` | Yes (with confirm) |
| `message_memories` | Curated screenshot memories | — | Yes (with confirm) |

---

## Authentication & Security Flow

1. **Login (`/login`):** Validates `LOGIN_ID` and `LOGIN_PASSWORD` from env vars → sets `olw_session` HTTP-only cookie + `sessionStorage["olw_tab_auth"]`.
2. **Memory Gate (`/challenge`):** 3 random questions from the question bank → sets `olw_gate` HTTP-only cookie.
3. **Page Protection:** `middleware.js` validates both cookies on every protected route; `TabAuthGuard.jsx` forces re-login on new tabs.
4. **API Protection:** Every route under `/api/**` (except `/api/auth/*`) calls `requireAuth()` from `lib/session.js` and returns `401` if unauthenticated.
5. **Privacy Note:** Keep this GitHub repo **private**. Google Drive folder links that use "anyone with the link" should never be posted publicly.

---

## Environment Variables

Set these in **`.env.local`** for local development and in **Vercel → Settings → Environment Variables** for production:

```env
# Auth
LOGIN_ID="your-login-id"
LOGIN_PASSWORD="your-login-password"
SESSION_SECRET="a-long-random-secret-string"

# Neon PostgreSQL
DATABASE_URL="postgres://..."

# Google Drive Service Account (server-side only — NEVER expose to client)
GOOGLE_SERVICE_ACCOUNT_EMAIL="your-service-account@your-project.iam.gserviceaccount.com"
GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
GOOGLE_DRIVE_ROOT_FOLDER_ID="1pUqL7Eyz8RcL4KLyfUGz6aIvtp9I9JqE"
GOOGLE_DRIVE_LETTERS_FOLDER_ID="1hwWAA9cjyqajmdYNz8tiSQg21-HgDAP9"
```

### One-Time Google Drive Setup
1. In **Google Cloud Console**, enable the **Google Drive API**.
2. Go to **IAM & Admin → Service Accounts** → create a service account → **Keys → Add Key → JSON**.
3. Copy `client_email` → `GOOGLE_SERVICE_ACCOUNT_EMAIL`, and `private_key` (keeping `\n` escapes) → `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY`.
4. Share both Drive folders (`PHOTOS` and `LETTERS`) with the `client_email` as **Editor**.
5. Add all 4 `GOOGLE_*` variables in Vercel and click **Redeploy**.

---

## Local Development & Deployment

```bash
npm install
npm run dev      # http://localhost:3000 (auto-redirects to /login)
npm run build    # Verify production build before pushing
```

Push changes to the private GitHub repo (`itsablink/Our_Little_World`) — Vercel deploys automatically on every push to `main`.
