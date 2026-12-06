# The Last Era Farewell — Organizer Console

Full-stack pass issuing & gate check-in app with cryptographically signed (HMAC-SHA256) QR passes.

## Features
- **Organizer PIN Lock** (default PIN: `0526`, configurable via `ORGANIZER_PIN`)
- **Pass Desk**: Issue signed passes, live ticket preview, downloadable PNG pass, WhatsApp sharing, searchable/filterable register, and pass revocation.
- **Gate Scanner**: Live webcam QR scanner + manual serial check-in (`TLE-0001`), showing **Valid · Admitted** (green), **Already Used** (amber), or **Revoked / Forged** (red).
- **Database**: Uses SQLite locally by default, and PostgreSQL in production when `DATABASE_URL` is set.

## Local Development

### 1. Backend
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

## Free Hosting (GitHub + Render + Vercel + Neon/Supabase)
1. **Push to GitHub**:
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
2. **Free Postgres Database** (recommended so passes don't reset when Render sleeps):
   - Create a free project on [neon.tech](https://neon.tech) or [supabase.com](https://supabase.com) and copy the `postgresql://...` connection string.
3. **Backend on Render** ([render.com](https://render.com)):
   - New → **Web Service** → connect your GitHub repo.
   - **Root Directory**: `backend`
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `uvicorn main:app --host 0.0.0.0 --port $PORT`
   - **Environment Variables**:
     - `ORGANIZER_PIN` = `0526` (or your preferred 4-digit PIN)
     - `PASS_SIGNING_SECRET` = any long random string
     - `DATABASE_URL` = your Neon/Supabase Postgres URL
     - `CORS_ORIGINS` = `*` (or your Vercel URL once deployed)
4. **Frontend on Vercel** ([vercel.com](https://vercel.com)):
   - Add New → **Project** → import the same GitHub repo.
   - **Root Directory**: `frontend`
   - **Environment Variables**:
     - `VITE_API_URL` = your Render backend URL (e.g. `https://your-api.onrender.com`)
   - Click **Deploy**.
