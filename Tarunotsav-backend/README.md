# Tarunotsav — Backend (Vercel serverless + MongoDB)
Deploy this folder as its own Vercel project (Framework: Other).
Env vars (see .env.example): MONGODB_URI, MONGODB_DB, ADMIN_PASSWORD, ADMIN_SECRET, ALLOWED_ORIGINS.
After deploy, copy the URL (e.g. https://tarunotsav-api.vercel.app) into config.js of the Participant and Admin sites.

Endpoints: /api/events /api/settings /api/registrations /api/checkin /api/staff /api/login
Roles: Main admin (ADMIN_PASSWORD, leave username empty) and event Heads (created in Admin -> Staff, limited to their events).

Your MongoDB Atlas link is already inside the included .env. On Vercel, paste the .env contents into Environment Variables (first Key box).
Atlas -> Network Access -> allow 0.0.0.0/0. Health check: /api/health  ->  {"ok":true,"db":true}

## Self-test page
Open the backend's root URL (https://YOUR-API.vercel.app/) — it runs 6 live checks (backend, MongoDB, events, settings, security, login) and shows green/red.
If the root shows 404 / all red: the repo root must contain the folders `api/` and `public/` plus package.json (not a parent folder that contains them).
