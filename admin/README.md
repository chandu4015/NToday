# NTODAY NEWS — Editorial Admin Portal (MySQL)

A content management portal built with **Next.js (App Router)** and **MySQL (`mysql2`)** for the NTODAY editorial team. Uses the exact same MySQL database (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`) as the rest of your NTODAY backend.

---

## Key Features

1. **Story Publishing & Editing (`articles` table in MySQL):**
   - Create and update Telugu headlines, summaries, and full news articles, plus optional English translations (`title_en`, `summary_en`, `content_en`).
   - Dynamic category loading from MySQL `categories` table (seeded with 11 default beats).
   - Toggle **Breaking News (`is_breaking`)** and switch **Draft / Published** status with one click.
   - Attach `.mp4` video streaming links.

2. **Image Upload & Media Preview:**
   - Upload cover images directly through `/api/upload` (stored on disk under `UPLOAD_DIR` / `admin/storage/uploads` and served via `/api/uploads/...`).
   - Or paste an external CDN image URL directly.

3. **Comment Moderation Queue (`comments` table in MySQL):**
   - View, approve, reject/flag, or delete reader comments.
   - Compatible with both standalone admin `comments` rows and `backend-auth`'s shared MySQL `comments` + `users` tables (`npm run migrate` safely adds moderation columns without altering existing app routes).

4. **MySQL Editor Authentication (`editors` table + signed `HttpOnly` session cookies):**
   - Verified against the `editors` table using salted `scrypt` password hashes.

---

## Quick Setup & Run (Windows PowerShell)

```powershell
cd admin
npm install
Copy-Item .env.example .env.local
notepad .env.local
```

Configure `admin/.env.local` with your MySQL database credentials (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`), `ADMIN_SESSION_SECRET`, and initial `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

Create/update the MySQL tables and seed the default channel, categories, and initial admin editor:
```powershell
npm run migrate
```

Start the development server:
```powershell
npm run dev
```
Open **`http://localhost:3000`** and sign in at `/login`.

### Creating Additional Editors
```powershell
npm run create-editor -- --email reporter@ntodaynews.com --password "StrongPassword123!" --role editor --name "Reporter Name"
```

### Production Build & Start
```powershell
npm run build
npm run start
```
