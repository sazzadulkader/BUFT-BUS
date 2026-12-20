# BUFT Bus Tracker

Live campus bus tracking, route finder, Black Board updates, and Ask AI assistant for BGMEA University of Fashion & Technology (BUFT).

## Deploy to Vercel

1. Push this project to a GitHub repository.
2. Go to [vercel.com/new](https://vercel.com/new) and import the repository (Vercel automatically detects `vercel.json`).
3. Add the required environment variable in **Project Settings → Environment Variables**:
   - `GEMINI_API_KEY` — required for **Ask AI** (`/api/chat`).
4. Click **Deploy**.

### Optional Environment Variables
See `.env.example` for optional overrides (`VITE_BONGOIOT_PROXY_URL`, `VITE_BUS_TELEMETRY_URL`, `BUFT_PORTAL_URL`, `BUFT_PORTAL_COOKIE`).

### Notes on Serverless Storage
On Vercel, `/api/notices` and `/api/visitors` run inside serverless functions using ephemeral `/tmp/buft-data` storage seeded from `data/`. They work out of the box, though data written in `/tmp` resets on cold starts.
