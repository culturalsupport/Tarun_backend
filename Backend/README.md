# Tarunotsav API — Vercel + MongoDB

## Deploy
1. Create a MongoDB Atlas database and database user. Allow network access from Vercel (Atlas Network Access).
2. Push this folder to a separate Git repository and import it into Vercel. Set the project Root Directory to `backend`.
3. Add environment variables from `.env.example`: `MONGODB_URI`, `JWT_SECRET`, `MAIN_ADMIN_EMAIL`, `MAIN_ADMIN_PASSWORD`, `FRONTEND_ORIGIN`, `NODE_ENV=production`.
4. Deploy. The API base URL is your Vercel project URL. Add it to `participant-site/config.js` and `admin-site/config.js`.
5. Change the bootstrap main-admin password after first deployment by changing `MAIN_ADMIN_PASSWORD` only if recreating the account; existing accounts are not overwritten.

## Local
`npm install`, copy `.env.example` to `.env` and fill it, then `npm run dev` (Vercel CLI) or `npm start`.
For local `npm start`, load `.env` with your preferred environment loader or export variables in the shell.

## API
- `GET /api/health`
- `GET /api/public/events`
- `POST /api/public/register`
- `GET /api/public/tickets?email=...`
- `POST /api/auth/login`
- Authenticated `/api/admin/events`, `/users`, `/participants`, `/checkin`.

## Security / production notes
- Never put MongoDB credentials or JWT secret in browser code.
- Configure exact participant/admin origins in `FRONTEND_ORIGIN`.
- Use HTTPS. Use a strong unique main-admin password and JWT secret.
- Ticket retrieval by email is convenient but is not identity verification. Before public launch, add email OTP verification or send tickets to the verified email. The current endpoint should be protected with rate limiting and CAPTCHA for a public-facing production deployment.
- Google Drive links are stored as supplied; users must set the file permission to “Anyone with the link – Viewer”. The system does not copy or host the music file.
- Vercel functions are stateless; MongoDB stores all persistent records.
