(() => {
  'use strict';

  const FIREBASE_APP_CDN = 'https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js';
  const FIREBASE_AUTH_CDN = 'https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js';
  const EMAILJS_API_URL = 'https://api.emailjs.com/api/v1.0/email/send';
  const OTP_TTL_MS = 5 * 60 * 1000;
  const RESEND_COOLDOWN_MS = 30 * 1000;
  const MAX_VERIFY_ATTEMPTS = 5;

  let firebaseAuthMod = null;
  let firebaseAuth = null;
  const emailJsOtpStore = new Map();

  function getConfig() {
    return window.APP_OTP_CONFIG || {};
  }

  function hasRealFirebaseConfig() {
    const cfg = getConfig().firebaseConfig;
    if (!cfg || !cfg.apiKey || !cfg.authDomain || !cfg.projectId || !cfg.appId) return false;
    return !Object.values(cfg).some((val) => typeof val === 'string' && val.startsWith('PASTE_YOUR_'));
  }

  function hasRealEmailJsConfig() {
    const ej = getConfig().emailjsConfig;
    return Boolean(ej && ej.serviceId && ej.templateId && ej.publicKey);
  }

  function getAppsScriptUrl() {
    const url = (getConfig().googleAppsScriptUrl || '').trim();
    return /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/.test(url) ? url : '';
  }

  function getServerBaseUrl() {
    const configured = (getConfig().otpServerUrl || '').trim().replace(/\/+$/, '');
    if (configured) return configured;
    const { hostname, port, origin } = window.location;
    if ((hostname === 'localhost' || hostname === '127.0.0.1') && port === '3000') {
      return origin;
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

  function generateSixDigitOtp() {
    if (window.crypto?.getRandomValues) {
      const arr = new Uint32Array(1);
      window.crypto.getRandomValues(arr);
      return String((arr[0] % 900000) + 100000);
    }
    return String(Math.floor(100000 + Math.random() * 900000));
  }

  function generateSalt() {
    if (window.crypto?.getRandomValues) {
      const bytes = new Uint8Array(16);
      window.crypto.getRandomValues(bytes);
      return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    }
    return `${Date.now()}-${Math.random()}`;
  }

  async function sha256Hex(text) {
    if (window.crypto?.subtle) {
      const data = new TextEncoder().encode(text);
      const digest = await window.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
    }
    return text;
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

  async function sendViaEmailJs(email) {
    const existing = emailJsOtpStore.get(email);
    if (existing && Date.now() - existing.lastSentAt < RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((RESEND_COOLDOWN_MS - (Date.now() - existing.lastSentAt)) / 1000);
      throw new Error(`Please wait ${waitSec}s before requesting another OTP.`);
    }

    const { serviceId, templateId, publicKey } = getConfig().emailjsConfig;
    const code = generateSixDigitOtp();
    const salt = generateSalt();
    const hash = await sha256Hex(`${salt}:${email}:${code}`);

    const res = await fetch(EMAILJS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: serviceId,
        template_id: templateId,
        user_id: publicKey,
        template_params: {
          to_email: email,
          email,
          user_email: email,
          recipient: email,
          to_name: email.split('@')[0],
          from_name: 'Krushna Narayan Gujar Patil',
          otp_code: code,
          otp: code,
          passcode: code,
          code,
          time: '5 minutes',
          message: `Your 6-digit Gmail verification OTP is: ${code} (valid for 5 minutes).`
        }
      })
    });

    if (!res.ok) {
      const errText = (await res.text().catch(() => '')).trim();
      throw new Error(errText || `EmailJS error (${res.status}). Check template variables.`);
    }

    emailJsOtpStore.set(email, {
      salt,
      hash,
      expiresAt: Date.now() + OTP_TTL_MS,
      lastSentAt: Date.now(),
      attempts: 0
    });

    return {
      ok: true,
      mode: 'emailjs-otp',
      email,
      provider: 'emailjs',
      message: `6-digit OTP sent to ${email} via EmailJS. Check Inbox or Spam.`
    };
  }

  async function verifyViaEmailJs(email, code) {
    const record = emailJsOtpStore.get(email);
    if (!record) {
      throw new Error('No active OTP found. Please click Send OTP first.');
    }
    if (Date.now() > record.expiresAt) {
      emailJsOtpStore.delete(email);
      throw new Error('OTP expired. Please request a new OTP.');
    }
    if (record.attempts >= MAX_VERIFY_ATTEMPTS) {
      emailJsOtpStore.delete(email);
      throw new Error('Too many wrong attempts. Please request a new OTP.');
    }

    const candidateHash = await sha256Hex(`${record.salt}:${email}:${code}`);
    if (candidateHash !== record.hash) {
      record.attempts += 1;
      throw new Error('Incorrect OTP code.');
    }

    emailJsOtpStore.delete(email);
    return {
      ok: true,
      mode: 'emailjs-otp',
      email,
      verificationToken: null,
      firebaseIdToken: null
    };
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
    if (baseUrl) {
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

    if (hasRealEmailJsConfig()) {
      return sendViaEmailJs(email);
    }

    throw new Error('No Email OTP provider is configured in firebase-config.js.');
  }

  async function verifyEmailOtp(rawEmail, code, activeMode) {
    const email = normalizeEmail(rawEmail);
    const cleanCode = String(code || '').trim();
    if (!email || !/^\d{6}$/.test(cleanCode)) {
      throw new Error('Please enter a valid email and 6-digit OTP code.');
    }

    if (activeMode === 'emailjs-otp' || (!activeMode && !getAppsScriptUrl() && !getServerBaseUrl() && hasRealEmailJsConfig())) {
      return verifyViaEmailJs(email, cleanCode);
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
    if (baseUrl) {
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

    if (hasRealEmailJsConfig()) {
      return verifyViaEmailJs(email, cleanCode);
    }

    throw new Error('Email OTP provider is not configured.');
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
    const hasEj = hasRealEmailJsConfig();
    if (hasFb && (hasGas || hasSrv || hasEj)) return 'Gmail Login + Email OTP Ready';
    if (hasGas) return 'Google OTP Server Ready';
    if (hasSrv) return 'Gmail SMTP OTP Ready';
    if (hasEj) return 'Gmail OTP Ready (EmailJS)';
    if (hasFb) return 'Gmail Login Ready';
    return 'Direct Email Mode';
  }

  window.OtpVerifier = {
    normalizeEmail,
    hasRealFirebaseConfig,
    hasRealEmailJsConfig,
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
