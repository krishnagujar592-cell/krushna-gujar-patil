# Gmail Login & Gmail OTP Setup — Krushna Gujar Patil

This project supports **both**:
1. **Continue with Gmail (Google Sign-In)** via Firebase Auth on GitHub Pages.
2. **6-Digit Email OTP sent to Gmail** via `server/server.js` (`nodemailer` + Gmail SMTP).

---

## Option A: Continue with Gmail (Google Sign-In) on GitHub Pages

1. Go to [Firebase Console](https://console.firebase.google.com/) and create a project.
2. Open **Authentication → Sign-in method → Google** and enable it.
3. Open **Authentication → Settings → Authorized domains** and add:
   - `krishnagujar592-cell.github.io`
   - `localhost` (for local testing)
4. Open **Project Settings → Your apps → Web app (`</>`)** and copy `firebaseConfig`.
5. Paste those values into `../firebase-config.js` and push to GitHub.

---

## Option B: Gmail Email OTP Server (`nodemailer`)

### 1. Create a Google App Password
1. Enable **2-Step Verification** on your Google Account (`krushnagujar555@gmail.com`).
2. Go to **Google Account → Security → App passwords** and generate a 16-character App Password.

### 2. Configure & Run Locally
```bash
cd server
pnpm install
cp .env.example .env
```

Set inside `.env`:
```env
GMAIL_USER=krushnagujar555@gmail.com
GMAIL_APP_PASSWORD=your_16_char_app_password
```
*(Or set `OTP_DEV_MODE=true` for local terminal-only testing without sending real emails.)*

Start the server:
```bash
pnpm start
```
Open `http://localhost:3000`.

### 3. Deploy Backend for GitHub Pages
Deploy `server/` on **Render** or **Railway** (Start command: `node server.js`, set `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `OTP_SECRET`, and `CORS_ORIGIN`), then paste that URL into `otpServerUrl` inside `../firebase-config.js` and push to GitHub.
