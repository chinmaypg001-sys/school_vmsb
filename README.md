# School QR Attendance & Homework (English + मराठी)

A zero-server school attendance and homework system using plain HTML/JavaScript, Supabase (free tier), and a Python QR card generator.

Each student gets one QR card (`https://yourapp.com/p.html?t=<token>`):
- **Teacher App (`web/index.html`)** scans the card to mark attendance (works offline with a local queue and syncs when back online).
- **Parent Page (`web/p.html`)** opens automatically from any phone camera to show that student's class homework in **English or मराठी** with zero app install or login.

## Project Structure

- `supabase/schema.sql` — Tables (`classes`, `students`, `attendance`, `homework`), `get_homework(p_token)` RPC, and Row Level Security (RLS) policies.
- `supabase/seed.sql` — Optional sample class (`Class 5A`) and sample homework.
- `cards/generate_cards.py` — Generates unique tokens, QR PNG images, `students_with_tokens.csv` for Supabase import, and `printable_cards.html` (A4 print layout).
- `cards/students.csv` — Sample 5-student CSV (`name,roll_no,class_id`).
- `web/` — Deployable static site (`index.html`, `p.html`, `homework.html`, `reports.html`, `config.js`, `i18n.js`, `common.js`, `styles.css`, `manifest.json`, `sw.js`).

## Setup Guide

### 1. Set up Supabase
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste and run `supabase/schema.sql`.
3. Create your first class before importing students (or run Step A of `supabase/seed.sql` to create `Class 5A` with `id = 1`).
4. Go to **Authentication -> Users -> Add user** and create a teacher email/password account.

### 2. Configure the Web App & Deploy `web/`
1. Open `web/config.js` and replace `YOUR_SUPABASE_URL` and `YOUR_SUPABASE_ANON_KEY` (found in Supabase **Project Settings -> API**).
   > **Never** use the `service_role` key in `web/config.js` — only the `anon` public key.
2. Deploy **only the `web/` folder** to Netlify, Vercel, or GitHub Pages (so `cards/students_with_tokens.csv` is never publicly exposed).
   - For local testing on your PC: run `python -m http.server 8000` inside `web/` and open `http://localhost:8000`.
   - Note: phone camera scanning requires **HTTPS** (which Netlify, Vercel, and GitHub Pages provide automatically).

### 3. Generate & Print QR Cards
1. Edit `cards/students.csv` with your students (`name,roll_no,class_id`).
2. Install Python dependency and run the generator with your hosted `p.html` URL:
   ```bash
   pip install -r cards/requirements.txt
   python cards/generate_cards.py --base-url "https://YOUR-SITE.netlify.app/p.html?t="
   ```
3. Import `cards/students_with_tokens.csv` into the `students` table in Supabase (**Table Editor -> students -> Import data from CSV**).
4. Open `cards/printable_cards.html` in a browser and click **Print / Save PDF**.

### 4. Use the App
- **Scan (`index.html`)**: Sign in once as teacher to cache the student roster for offline name display, then scan cards. Offline scans stay in `localStorage` and sync automatically when online.
- **Homework (`homework.html`)**: Post and manage homework per class.
- **Reports (`reports.html`)**: View daily not-scanned/absent students, mark unmarked students absent at day end, and export or print monthly attendance percentages (with UTF-8 BOM CSV for Marathi names).
