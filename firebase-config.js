// Gmail Login (Google Sign-In via Firebase) + Gmail Email OTP Server Configuration
//
// A) For "Continue with Gmail (Google Login)" on GitHub Pages:
//    1. Create a free project at https://console.firebase.google.com/
//    2. Authentication -> Sign-in method -> Enable "Google"
//    3. Authentication -> Settings -> Authorized domains -> Add:
//       krishnagujar592-cell.github.io  (and localhost for local testing)
//    4. Project Settings -> Your apps -> Web app -> Paste firebaseConfig below.
//
// B) For sending 6-digit OTP directly to visitors' Gmail inbox:
//    1. Host server/ (on Render, Railway, or locally) with GMAIL_USER & GMAIL_APP_PASSWORD in .env
//    2. Set otpServerUrl below to your deployed server URL (e.g. "https://krushna-otp.onrender.com").
//       When running locally on http://localhost:3000, the website detects it automatically.

window.APP_OTP_CONFIG = {
  otpServerUrl: '',

  firebaseConfig: {
    apiKey: 'PASTE_YOUR_FIREBASE_API_KEY',
    authDomain: 'PASTE_YOUR_PROJECT.firebaseapp.com',
    projectId: 'PASTE_YOUR_PROJECT_ID',
    storageBucket: 'PASTE_YOUR_PROJECT.firebasestorage.app',
    messagingSenderId: 'PASTE_YOUR_MESSAGING_SENDER_ID',
    appId: 'PASTE_YOUR_APP_ID'
  }
};
