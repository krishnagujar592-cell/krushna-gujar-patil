// EmailJS + Google Apps Script + Firebase + Node.js Server Configuration
//
// Active on GitHub Pages: EmailJS (sends 6-digit OTP straight to visitor's Gmail)

window.APP_OTP_CONFIG = {
  emailjsConfig: {
    serviceId: 'service_bnmqywn',
    templateId: 'template_z2dm18aw',
    publicKey: 'crncoDBynVOJmTGtn'
  },

  googleAppsScriptUrl: '',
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
