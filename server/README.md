# OTP Verification Setup — Krushna Gujar Patil

This project supports **both**:
1. **Firebase Phone SMS OTP** directly from GitHub Pages (zero backend required).
2. **Node.js OTP & Contact Server** (`server/server.js`) for local development or deployment on Render / Railway / Vercel.

---

## Option A: Firebase Phone SMS OTP (for GitHub Pages)

1. Go to [Firebase Console](https://console.firebase.google.com/) and create a project.
2. Open **Authentication → Sign-in method → Phone** and enable it.
3. Open **Authentication → Settings → Authorized domains** and add:
   - `krishnagujar592-cell.github.io`
   - `localhost` (for local testing)
4. Open **Project Settings → Your apps → Web app (`</>`)** and copy `firebaseConfig`.
5. Paste those values into `../firebase-config.js` and push to GitHub.

---

## Option B: Node.js OTP Server (Local / Render / Railway)

### 1. Install dependencies & configure `.env`
```bash
cd server
pnpm install
cp .env.example .env
```

In `.env`:
- For real Indian SMS OTP, set `FAST2SMS_API_KEY=...` (or Twilio credentials).
- For quick local terminal testing without an SMS API key, set `OTP_DEV_MODE=true`.
- If also verifying Firebase Phone Auth submissions on the backend, set `FIREBASE_WEB_API_KEY=...`.

### 2. Run locally
```bash
pnpm start
```
Open `http://localhost:3000` in your browser.

### 3. Deploy backend for GitHub Pages
Host the `server/` directory on **Render** or **Railway** (Start command: `node server.js`), then set `otpServerUrl` in `../firebase-config.js` to your deployed server URL and push to GitHub.
