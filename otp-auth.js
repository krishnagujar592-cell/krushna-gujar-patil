(() => {
  'use strict';

  const FIREBASE_APP_CDN = 'https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js';
  const FIREBASE_AUTH_CDN = 'https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js';

  let firebaseAuthMod = null;
  let firebaseAuth = null;
  let recaptchaVerifier = null;
  let confirmationResult = null;

  function getConfig() {
    return window.APP_OTP_CONFIG || {};
  }

  function hasRealFirebaseConfig() {
    const cfg = getConfig().firebaseConfig;
    if (!cfg || !cfg.apiKey || !cfg.authDomain || !cfg.projectId || !cfg.appId) return false;
    return !Object.values(cfg).some((val) => typeof val === 'string' && val.startsWith('PASTE_YOUR_'));
  }

  function getServerBaseUrl() {
    const configured = (getConfig().otpServerUrl || '').trim().replace(/\/+$/, '');
    if (configured) return configured;
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      return window.location.origin;
    }
    return '';
  }

  function normalizePhone(rawInput) {
    const cleaned = String(rawInput || '').replace(/[\s()-]/g, '');
    if (/^\+[1-9]\d{7,14}$/.test(cleaned)) return cleaned;
    if (/^[6-9]\d{9}$/.test(cleaned)) {
      const code = getConfig().defaultCountryCode || '+91';
      return `${code}${cleaned}`;
    }
    return null;
  }

  async function ensureFirebaseAuth() {
    if (firebaseAuth && firebaseAuthMod) return { auth: firebaseAuth, mod: firebaseAuthMod };
    const [{ initializeApp, getApps }, authMod] = await Promise.all([
      import(FIREBASE_APP_CDN),
      import(FIREBASE_AUTH_CDN)
    ]);
    const cfg = getConfig().firebaseConfig;
    const app = getApps().length ? getApps()[0] : initializeApp(cfg);
    firebaseAuth = authMod.getAuth(app);
    firebaseAuthMod = authMod;
    return { auth: firebaseAuth, mod: firebaseAuthMod };
  }

  function clearRecaptcha() {
    if (recaptchaVerifier) {
      try {
        recaptchaVerifier.clear();
      } catch {
        // Ignore cleanup errors
      }
      recaptchaVerifier = null;
    }
    const container = document.getElementById('recaptcha-container');
    if (container) container.replaceChildren();
  }

  async function sendViaFirebase(phone) {
    const { auth, mod } = await ensureFirebaseAuth();
    clearRecaptcha();
    recaptchaVerifier = new mod.RecaptchaVerifier(auth, 'recaptcha-container', {
      size: 'invisible'
    });
    try {
      confirmationResult = await mod.signInWithPhoneNumber(auth, phone, recaptchaVerifier);
      return { ok: true, mode: 'firebase', phone };
    } catch (err) {
      clearRecaptcha();
      throw err;
    }
  }

  async function verifyViaFirebase(code) {
    if (!confirmationResult) {
      throw new Error('Please request an SMS OTP first.');
    }
    const cred = await confirmationResult.confirm(code);
    const firebaseIdToken = await cred.user.getIdToken();
    return {
      ok: true,
      mode: 'firebase',
      phone: cred.user.phoneNumber,
      firebaseIdToken,
      verificationToken: null
    };
  }

  async function sendViaServer(baseUrl, phone) {
    const res = await fetch(`${baseUrl}/api/otp/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'OTP server could not send OTP.');
    }
    return { ok: true, mode: 'server', provider: data.provider, phone, message: data.message };
  }

  async function verifyViaServer(baseUrl, phone, code) {
    const res = await fetch(`${baseUrl}/api/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, code })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'OTP verification failed.');
    }
    return {
      ok: true,
      mode: 'server',
      phone: data.phone,
      verificationToken: data.verificationToken,
      firebaseIdToken: null
    };
  }

  async function sendOtp(rawPhone) {
    const phone = normalizePhone(rawPhone);
    if (!phone) {
      throw new Error('Enter a valid 10-digit Indian mobile number or E.164 format (+91...).');
    }

    if (hasRealFirebaseConfig()) {
      return sendViaFirebase(phone);
    }

    const baseUrl = getServerBaseUrl();
    if (baseUrl) {
      return sendViaServer(baseUrl, phone);
    }

    throw new Error(
      'OTP not configured yet: paste your Firebase Web Config in firebase-config.js (for GitHub Pages) or run the Node.js server in server/.'
    );
  }

  async function verifyOtp(rawPhone, code, activeMode) {
    const phone = normalizePhone(rawPhone);
    const cleanCode = String(code || '').trim();
    if (!phone || !/^\d{6}$/.test(cleanCode)) {
      throw new Error('Please enter the 6-digit OTP code.');
    }

    if (activeMode === 'firebase' || (!activeMode && hasRealFirebaseConfig())) {
      return verifyViaFirebase(cleanCode);
    }

    const baseUrl = getServerBaseUrl();
    if (baseUrl) {
      return verifyViaServer(baseUrl, phone, cleanCode);
    }

    throw new Error('No active OTP provider found.');
  }

  async function submitContactToServer(payload) {
    const baseUrl = getServerBaseUrl();
    if (!baseUrl) return null;

    const res = await fetch(`${baseUrl}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Could not submit inquiry to server.');
    }
    return data;
  }

  function getActiveModeLabel() {
    if (hasRealFirebaseConfig()) return 'Firebase SMS OTP Ready';
    if (getServerBaseUrl()) return 'Node.js OTP Server Ready';
    return 'Setup Required (firebase-config.js)';
  }

  window.OtpVerifier = {
    normalizePhone,
    hasRealFirebaseConfig,
    getServerBaseUrl,
    getActiveModeLabel,
    sendOtp,
    verifyOtp,
    submitContactToServer
  };
})();
