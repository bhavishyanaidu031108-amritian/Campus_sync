# Campus Sync — Frontend

Responsive React + Vite web interface for the **Campus Sync** university event management platform. Connects to the existing Flask REST API deployed on Render.

## Tech Stack

- **React 18** + **Vite 6** (JavaScript)
- **Tailwind CSS v4**
- **React Router v6** (with SPA rewrite configured in `vercel.json`)
- **Lucide React** icons

## Environment Variables

Create `frontend/.env` (copy from `frontend/.env.example`):

```env
VITE_API_BASE_URL=https://campus-sync-m7o7.onrender.com
```

> Do not store Supabase service-role/secret keys in the frontend. All database requests go through the Flask backend API.

## Run Locally

```powershell
cd frontend
npm install
npm run dev
```

Vite starts on `http://127.0.0.1:5173`.

To test against a local Flask backend instead of Render, set `VITE_API_BASE_URL=http://127.0.0.1:8080` in `frontend/.env`.

## Production Build

```powershell
cd frontend
npm run build
npm run preview
```

## Deploy to Vercel

1. Import the `Campus_sync` GitHub repository in [Vercel](https://vercel.com).
2. Set **Root Directory** to `frontend`.
3. Verify build settings:
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Add environment variable:
   - `VITE_API_BASE_URL` = `https://campus-sync-m7o7.onrender.com`
5. Deploy. `vercel.json` handles React Router page refreshes automatically.
