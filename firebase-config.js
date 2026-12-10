// Google OTP Server (Google Apps Script) + Gmail Login (Firebase) + Node.js Server Configuration
//
// A) FREE Google Apps Script OTP Server (Recommended for GitHub Pages — no Render/Railway needed):
//    1. Open https://script.google.com -> New project
//    2. Paste code from google-apps-script/Code.gs and Save
//    3. Deploy -> New deployment -> Web app -> Execute as: Me | Who has access: Anyone
//    4. Copy the Web App URL (ending in /exec) and paste it into googleAppsScriptUrl below:
//
// B) Optional Node.js OTP Server (Render / Railway / Local):
//    Set otpServerUrl below (e.g. "https://krushna-otp.onrender.com").
//
// C) Optional "Continue with Gmail (Google Login)" via Firebase:
//    Paste your firebaseConfig from Firebase Console -> Project Settings -> Web App.

window.APP_OTP_CONFIG = {
  googleAppsScriptUrl: 'https://script.google.com/macros/s/AKfycbwIwmzKAggiyXRXBWf6kFp2_mT2O23xZXxhQuj0AW6ig8zjkDAUnQAKPHNSpgG1gD-L/exec',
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
