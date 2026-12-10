// Firebase Phone SMS OTP + Optional Node.js Backend Configuration
// 1. Create a free Firebase project at https://console.firebase.google.com/
// 2. Authentication -> Sign-in method -> Enable "Phone"
// 3. Authentication -> Settings -> Authorized domains -> Add:
//    krishnagujar592-cell.github.io  (and localhost for local testing)
// 4. Project Settings -> Your apps -> Web app -> Copy firebaseConfig below:

window.APP_OTP_CONFIG = {
  defaultCountryCode: '+91',

  // Optional: set to your deployed Node.js OTP server URL (e.g. "https://krushna-otp-server.onrender.com")
  // or leave empty ("") to use Firebase Phone Auth directly on GitHub Pages.
  // When running locally on http://localhost:3000, the site automatically detects http://localhost:3000.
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
