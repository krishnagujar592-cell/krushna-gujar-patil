(() => {
  'use strict';

  const FIREBASE_APP_CDN = 'https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js';
  const FIREBASE_AUTH_CDN = 'https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js';

  let firebaseAuthMod = null;
  let firebaseAuth = null;

  function getConfig() {
    return window.APP_OTP_CONFIG || {};
  }

  function hasRealFirebaseConfig() {
    const cfg = getConfig().firebaseConfig;
    if (!cfg || !cfg.apiKey || !cfg.authDomain || !cfg.projectId || !cfg.appId) return false;
    return !Object.values(cfg).some((val) => typeof val === 'string' && val.startsWith('PASTE_YOUR_'));
  }

  function getAppsScriptUrl() {
    const url = (getConfig().googleAppsScriptUrl || '').trim();
    return /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/.test(url) ? url : '';
  }

  function getServerBaseUrl() {
    const configured = (getConfig().otpServerUrl || '').trim().replace(/\/+$/, '');
    if (configured) return configured;
    const { hostname, port, protocol, origin } = window.location;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return port === '3000' ? origin : 'http://127.0.0.1:3000';
    }
    if (
      protocol !== 'https:' ||
      hostname === 'appassets.androidplatform.net' ||
      hostname === ''
    ) {
      return 'http://127.0.0.1:3000';
    }
    return '';
  }

  function normalizeEmail(rawEmail) {
    const cleaned = String(rawEmail || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned) || cleaned.length > 254) {
      return null;
    }
    return cleaned;
  }

  async function postToAppsScript(url, payload) {
    // Use text/plain to avoid CORS OPTIONS preflight against script.google.com
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Google Apps Script OTP request failed.');
    }
    return data;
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

  async function signInWithGmail() {
    if (!hasRealFirebaseConfig()) {
      throw new Error(
        'Gmail Login needs your Firebase Web Config in firebase-config.js (enable Google provider in Firebase Console).'
      );
    }
    const { auth, mod } = await ensureFirebaseAuth();
    const provider = new mod.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    const result = await mod.signInWithPopup(auth, provider);
    const user = result.user;
    const firebaseIdToken = await user.getIdToken();
    return {
      ok: true,
      mode: 'google-gmail',
      name: user.displayName || '',
      email: (user.email || '').toLowerCase(),
      firebaseIdToken
    };
  }

  async function signOutGmail() {
    if (!firebaseAuth || !firebaseAuthMod) return;
    await firebaseAuthMod.signOut(firebaseAuth);
  }

  async function sendEmailOtp(rawEmail) {
    const email = normalizeEmail(rawEmail);
    if (!email) {
      throw new Error('Please enter a valid Gmail or email address.');
    }

    const gasUrl = getAppsScriptUrl();
    if (gasUrl) {
      const data = await postToAppsScript(gasUrl, { action: 'send', email });
      return {
        ok: true,
        mode: 'gmail-otp',
        email: data.email || email,
        provider: data.provider || 'google-apps-script',
        message: data.message,
        devOtp: null
      };
    }

    const baseUrl = getServerBaseUrl();
    if (!baseUrl) {
      throw new Error(
        'OTP server is not deployed for GitHub Pages yet. Test locally at http://localhost:3000, or deploy server/ on Render and add otpServerUrl in firebase-config.js.'
      );
    }

    const res = await fetch(`${baseUrl}/api/otp/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Could not send OTP to Gmail.');
    }
    return {
      ok: true,
      mode: 'gmail-otp',
      email: data.email || email,
      provider: data.provider,
      message: data.message,
      devOtp: data.devOtp || null
    };
  }

  async function verifyEmailOtp(rawEmail, code) {
    const email = normalizeEmail(rawEmail);
    const cleanCode = String(code || '').trim();
    if (!email || !/^\d{6}$/.test(cleanCode)) {
      throw new Error('Please enter a valid email and 6-digit OTP code.');
    }

    const gasUrl = getAppsScriptUrl();
    if (gasUrl) {
      const data = await postToAppsScript(gasUrl, { action: 'verify', email, code: cleanCode });
      return {
        ok: true,
        mode: 'gmail-otp',
        email: data.email || email,
        verificationToken: data.verificationToken,
        firebaseIdToken: null
      };
    }

    const baseUrl = getServerBaseUrl();
    if (!baseUrl) {
      throw new Error('Email OTP server URL is not configured.');
    }

    const res = await fetch(`${baseUrl}/api/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, code: cleanCode })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Incorrect OTP code.');
    }
    return {
      ok: true,
      mode: 'gmail-otp',
      email: data.email || email,
      verificationToken: data.verificationToken,
      firebaseIdToken: null
    };
  }

  async function submitContactToServer(payload) {
    const gasUrl = getAppsScriptUrl();
    if (gasUrl && payload.verificationToken) {
      return postToAppsScript(gasUrl, { action: 'contact', ...payload });
    }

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
    const hasFb = hasRealFirebaseConfig();
    const hasGas = Boolean(getAppsScriptUrl());
    const hasSrv = Boolean(getServerBaseUrl());
    if (hasFb && (hasGas || hasSrv)) return 'Gmail Login + Google OTP Ready';
    if (hasGas) return 'Google OTP Server Ready';
    if (hasFb) return 'Gmail Login Ready';
    if (hasSrv) return 'Local OTP Server Ready';
    return 'Google OTP Setup Needed';
  }

  window.OtpVerifier = {
    normalizeEmail,
    hasRealFirebaseConfig,
    getAppsScriptUrl,
    getServerBaseUrl,
    getActiveModeLabel,
    signInWithGmail,
    signOutGmail,
    sendEmailOtp,
    verifyEmailOtp,
    submitContactToServer
  };
})();
