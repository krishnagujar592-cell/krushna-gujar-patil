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
  const serverOtpChallengeMap = new Map();
  const EMAIL_LINK_STORAGE_KEY = 'kgp_email_link_pending_v1';
  const EMAILJS_OTP_STORAGE_PREFIX = 'kgp_emailjs_otp_v1:';
  const REDIRECT_PENDING_KEY = 'kgp_google_redirect_pending';
  const NETWORK_TIMEOUT_MS = 12000;
  let workerEmailDisabled = false;

  function withTimeout(promise, ms, message) {
    let timerId;
    return Promise.race([
      promise,
      new Promise((_, reject) => {
        timerId = setTimeout(() => {
          reject(new Error(message || 'Network timeout. Please check your internet connection and try again.'));
        }, ms);
      })
    ]).finally(() => clearTimeout(timerId));
  }

  async function fetchWithTimeout(url, options = {}, timeoutMs = NETWORK_TIMEOUT_MS) {
    if (typeof AbortController === 'undefined') {
      return withTimeout(fetch(url, options), timeoutMs, 'Network timeout. Please try again.');
    }
    const controller = new AbortController();
    const timerId = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } catch (err) {
      if (err && err.name === 'AbortError') {
        throw new Error('Request timed out. Please check your internet connection and retry.');
      }
      throw err;
    } finally {
      clearTimeout(timerId);
    }
  }

  function getStoredEmailOtpRecord(email) {
    let record = emailJsOtpStore.get(email) || null;
    if (record) return record;
    try {
      const raw = sessionStorage.getItem(EMAILJS_OTP_STORAGE_PREFIX + email);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || !parsed.hash) return null;
      emailJsOtpStore.set(email, parsed);
      return parsed;
    } catch {
      return null;
    }
  }

  function saveStoredEmailOtpRecord(email, record) {
    emailJsOtpStore.set(email, record);
    try {
      sessionStorage.setItem(EMAILJS_OTP_STORAGE_PREFIX + email, JSON.stringify(record));
    } catch {
      // Ignore storage restrictions; in-memory record still works for this page.
    }
  }

  function deleteStoredEmailOtpRecord(email) {
    emailJsOtpStore.delete(email);
    try {
      sessionStorage.removeItem(EMAILJS_OTP_STORAGE_PREFIX + email);
    } catch {
      // Ignore storage restrictions.
    }
  }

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
    const { hostname, port, origin } = window.location;
    if (
      hostname.endsWith('.workers.dev') ||
      hostname.endsWith('.pages.dev') ||
      ((hostname === 'localhost' || hostname === '127.0.0.1') && port === '3000')
    ) {
      return origin;
    }
    const configured = (getConfig().otpServerUrl || '').trim().replace(/\/+$/, '');
    if (configured) return configured;
    return '';
  }

  function getAssistantServerUrl() {
    const base = getServerBaseUrl();
    if (base) return base;
    const { hostname, protocol } = window.location;
    if (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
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
    const res = await fetchWithTimeout(url, {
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

  async function sendViaEmailJs(email, rawName) {
    const existing = getStoredEmailOtpRecord(email);
    if (existing && Date.now() - existing.lastSentAt < RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((RESEND_COOLDOWN_MS - (Date.now() - existing.lastSentAt)) / 1000);
      throw new Error(`Please wait ${waitSec}s before requesting another OTP.`);
    }

    const { serviceId, templateId, publicKey } = getConfig().emailjsConfig;
    const code = generateSixDigitOtp();
    const salt = generateSalt();
    const hash = await sha256Hex(`${salt}:${email}:${code}`);
    const displayName = String(rawName || '').trim() || email.split('@')[0];
    const messageText = `Your 6-digit Gmail verification OTP is: ${code} (valid for 5 minutes).`;

    const res = await fetchWithTimeout(EMAILJS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: serviceId,
        template_id: templateId,
        user_id: publicKey,
        template_params: {
          to_email: email,
          recipient_email: email,
          email,
          user_email: email,
          recipient: email,
          to: email,
          customer_email: email,
          reply_to: 'krushnagujar55@gmail.com',
          to_name: displayName,
          name: displayName,
          user_name: displayName,
          from_name: 'Krushna Narayan Gujar Patil',
          app_name: 'Krushna Narayan Gujar Patil Customer Portal',
          subject: `${code} is your Gmail verification OTP`,
          otp_code: code,
          otp: code,
          passcode: code,
          verification_code: code,
          otpCode: code,
          code,
          time: '5 minutes',
          expiry: '5 minutes',
          message: messageText,
          content: messageText
        }
      })
    });

    if (!res.ok) {
      const errText = (await res.text().catch(() => '')).trim();
      throw new Error(errText || `EmailJS error (${res.status}). Check template variables.`);
    }

    saveStoredEmailOtpRecord(email, {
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
      message: `6-digit OTP sent to ${email} via EmailJS. Check Inbox or Spam (valid for 5 minutes).`
    };
  }

  async function verifyViaEmailJs(email, code) {
    const record = getStoredEmailOtpRecord(email);
    if (!record) {
      throw new Error('No active OTP found. Please click Send OTP first.');
    }
    if (Date.now() > record.expiresAt) {
      deleteStoredEmailOtpRecord(email);
      throw new Error('OTP expired. Please request a new OTP.');
    }
    if (record.attempts >= MAX_VERIFY_ATTEMPTS) {
      deleteStoredEmailOtpRecord(email);
      throw new Error('Too many wrong attempts. Please request a new OTP.');
    }

    const candidateHash = await sha256Hex(`${record.salt}:${email}:${code}`);
    if (candidateHash !== record.hash) {
      record.attempts += 1;
      saveStoredEmailOtpRecord(email, record);
      throw new Error('Incorrect OTP code.');
    }

    deleteStoredEmailOtpRecord(email);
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
    const [{ initializeApp, getApps }, authMod] = await withTimeout(
      Promise.all([import(FIREBASE_APP_CDN), import(FIREBASE_AUTH_CDN)]),
      10000,
      'Firebase authentication took too long to load. Please check your connection and retry.'
    );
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

    try {
      const result = await mod.signInWithPopup(auth, provider);
      const user = result.user;
      const firebaseIdToken = await user.getIdToken();
      return {
        ok: true,
        mode: 'google-gmail',
        uid: user.uid,
        name: user.displayName || '',
        email: (user.email || '').toLowerCase(),
        firebaseIdToken
      };
    } catch (err) {
      if (err?.code === 'auth/popup-blocked' || err?.code === 'auth/operation-not-supported-in-this-environment') {
        try {
          sessionStorage.setItem(REDIRECT_PENDING_KEY, '1');
        } catch {
          // Ignore sessionStorage errors
        }
        await mod.signInWithRedirect(auth, provider);
        return { ok: false, redirected: true };
      }
      throw err;
    }
  }

  async function checkGmailRedirectResult() {
    if (!hasRealFirebaseConfig()) return null;
    let pending = false;
    try {
      pending = sessionStorage.getItem(REDIRECT_PENDING_KEY) === '1';
    } catch {
      pending = false;
    }
    if (!pending) return null;

    try {
      const { auth, mod } = await ensureFirebaseAuth();
      const result = await withTimeout(mod.getRedirectResult(auth), 8000);
      if (!result || !result.user) return null;
      const user = result.user;
      const firebaseIdToken = await user.getIdToken();
      return {
        ok: true,
        mode: 'google-gmail',
        uid: user.uid,
        name: user.displayName || '',
        email: (user.email || '').toLowerCase(),
        firebaseIdToken
      };
    } catch {
      return null;
    } finally {
      try {
        sessionStorage.removeItem(REDIRECT_PENDING_KEY);
      } catch {
        // Ignore cleanup errors
      }
    }
  }

  async function signOutGmail() {
    if (!hasRealFirebaseConfig()) return;
    try {
      const { auth, mod } = await ensureFirebaseAuth();
      await mod.signOut(auth);
    } catch {
      // Ignore signOut cleanup errors
    }
  }

  function formatFirebaseAuthError(err) {
    const code = err?.code || '';
    if (code === 'auth/email-already-in-use') {
      return 'This Gmail already has a Cloud account. Switch to "Cloud Login".';
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return 'Incorrect Gmail or password. Try again or tap "Forgot Password?".';
    }
    if (code === 'auth/weak-password') {
      return 'Password is too weak. Use 8+ chars with A-Z, a-z, 0-9, and @#$!.';
    }
    if (code === 'auth/invalid-email') {
      return 'Please enter a valid Gmail or email address.';
    }
    if (code === 'auth/too-many-requests') {
      return 'Too many attempts. Firebase temporarily locked requests — try again later.';
    }
    if (code === 'auth/unauthorized-domain') {
      return `Add "${window.location.hostname}" to Firebase Console -> Authentication -> Settings -> Authorized domains.`;
    }
    if (code === 'auth/operation-not-allowed') {
      return 'Enable "Email link (passwordless sign-in)" inside Firebase Console -> Authentication -> Sign-in method -> Email/Password.';
    }
    return err?.message || 'Firebase authentication failed.';
  }

  async function signUpFirebaseEmail(rawName, rawEmail, password) {
    if (!hasRealFirebaseConfig()) {
      throw new Error('Firebase config is missing in firebase-config.js.');
    }
    const name = String(rawName || '').trim();
    const email = normalizeEmail(rawEmail);
    const strength = evaluatePasswordStrength(password);

    if (!name) throw new Error('Please enter your full name.');
    if (!email) throw new Error('Please enter a valid Gmail or email address.');
    if (!strength.valid) {
      throw new Error('Password must be 8+ chars with uppercase (A-Z), lowercase (a-z), number (0-9), and symbol (@#$!).');
    }

    const { auth, mod } = await ensureFirebaseAuth();
    try {
      const cred = await mod.createUserWithEmailAndPassword(auth, email, password);
      const user = cred.user;
      if (mod.updateProfile) {
        await mod.updateProfile(user, { displayName: name }).catch(() => {});
      }
      let verificationSent = false;
      if (mod.sendEmailVerification) {
        await mod.sendEmailVerification(user).then(() => { verificationSent = true; }).catch(() => {});
      }
      const firebaseIdToken = await user.getIdToken();
      return {
        ok: true,
        mode: 'firebase-email',
        uid: user.uid,
        name,
        email: (user.email || email).toLowerCase(),
        emailVerified: Boolean(user.emailVerified),
        verificationSent,
        firebaseIdToken
      };
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err));
    }
  }

  async function signInFirebaseEmail(rawEmail, password) {
    if (!hasRealFirebaseConfig()) {
      throw new Error('Firebase config is missing in firebase-config.js.');
    }
    const email = normalizeEmail(rawEmail);
    if (!email) throw new Error('Please enter a valid Gmail or email address.');
    if (typeof password !== 'string' || !password) {
      throw new Error('Please enter your password.');
    }

    const { auth, mod } = await ensureFirebaseAuth();
    try {
      const cred = await mod.signInWithEmailAndPassword(auth, email, password);
      const user = cred.user;
      const firebaseIdToken = await user.getIdToken();
      return {
        ok: true,
        mode: 'firebase-email',
        uid: user.uid,
        name: user.displayName || email.split('@')[0],
        email: (user.email || email).toLowerCase(),
        emailVerified: Boolean(user.emailVerified),
        firebaseIdToken
      };
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err));
    }
  }

  async function sendFirebaseVerificationEmail() {
    const { auth, mod } = await ensureFirebaseAuth();
    const user = auth.currentUser;
    if (!user) throw new Error('Please log in with your Cloud Gmail account first.');
    if (user.emailVerified) return { ok: true, alreadyVerified: true };
    try {
      await mod.sendEmailVerification(user);
      return { ok: true, email: (user.email || '').toLowerCase() };
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err));
    }
  }

  async function reloadFirebaseVerification() {
    const { auth } = await ensureFirebaseAuth();
    const user = auth.currentUser;
    if (!user) return { ok: false, emailVerified: false };
    await user.reload();
    return {
      ok: true,
      emailVerified: Boolean(user.emailVerified),
      email: (user.email || '').toLowerCase()
    };
  }

  async function resetFirebasePassword(rawEmail) {
    if (!hasRealFirebaseConfig()) {
      throw new Error('Firebase config is missing in firebase-config.js.');
    }
    const email = normalizeEmail(rawEmail);
    if (!email) throw new Error('Enter your registered Gmail address first to reset password.');
    const { auth, mod } = await ensureFirebaseAuth();
    try {
      await mod.sendPasswordResetEmail(auth, email);
      return { ok: true, email };
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err));
    }
  }

  async function sendFirebaseEmailLink(rawName, rawEmail) {
    if (!hasRealFirebaseConfig()) {
      throw new Error('Firebase config is missing in firebase-config.js.');
    }
    const name = String(rawName || '').trim();
    const email = normalizeEmail(rawEmail);
    if (!email) throw new Error('Please enter a valid Gmail or email address.');

    const { auth, mod } = await ensureFirebaseAuth();
    const redirectUrl = `${window.location.origin}${window.location.pathname}`;
    const actionCodeSettings = {
      url: redirectUrl,
      handleCodeInApp: true
    };

    try {
      await mod.sendSignInLinkToEmail(auth, email, actionCodeSettings);
      try {
        localStorage.setItem(EMAIL_LINK_STORAGE_KEY, JSON.stringify({
          email,
          name: name || email.split('@')[0],
          sentAt: Date.now()
        }));
      } catch {
        // Ignore storage errors
      }
      return {
        ok: true,
        email,
        message: `Passwordless login link sent to ${email}. Open Gmail (Inbox or Spam) and tap the link to unlock!`
      };
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err));
    }
  }

  async function completeFirebaseEmailLink(rawFallbackEmail = '', rawFallbackName = '') {
    if (!hasRealFirebaseConfig()) return null;
    const href = window.location.href;
    if (!href.includes('oobCode=')) return null;
    try {
      const { auth, mod } = await ensureFirebaseAuth();
      if (!mod.isSignInWithEmailLink(auth, href)) return null;

      let pending = null;
      try {
        const raw = localStorage.getItem(EMAIL_LINK_STORAGE_KEY);
        pending = raw ? JSON.parse(raw) : null;
      } catch {
        pending = null;
      }

      const emailFromPending = normalizeEmail(rawFallbackEmail || pending?.email);
      if (!emailFromPending) {
        return {
          ok: false,
          needsEmailConfirm: true,
          error: 'Confirm the Gmail address you entered for the login link and tap Complete Login.'
        };
      }

      const result = await mod.signInWithEmailLink(auth, emailFromPending, href);
      try {
        localStorage.removeItem(EMAIL_LINK_STORAGE_KEY);
      } catch {
        // Ignore cleanup errors
      }
      if (window.history?.replaceState) {
        window.history.replaceState({}, document.title, `${window.location.origin}${window.location.pathname}`);
      }

      const user = result.user;
      const name = String(rawFallbackName || '').trim() || pending?.name || user.displayName || emailFromPending.split('@')[0];
      if (mod.updateProfile && name && !user.displayName) {
        await mod.updateProfile(user, { displayName: name }).catch(() => {});
      }
      const firebaseIdToken = await user.getIdToken();
      return {
        ok: true,
        mode: 'firebase-email-link',
        uid: user.uid,
        name,
        email: (user.email || emailFromPending).toLowerCase(),
        emailVerified: true,
        firebaseIdToken
      };
    } catch (err) {
      return {
        ok: false,
        error: formatFirebaseAuthError(err)
      };
    }
  }

  async function sendEmailOtp(rawEmail, rawName) {
    const email = normalizeEmail(rawEmail);
    if (!email) {
      throw new Error('Please enter a valid Gmail or email address.');
    }
    const customerName = String(rawName || '').trim();

    let lastErr = null;
    const gasUrl = getAppsScriptUrl();
    if (gasUrl) {
      try {
        const data = await postToAppsScript(gasUrl, { action: 'send', email });
        return {
          ok: true,
          mode: 'gas-otp',
          email: data.email || email,
          provider: data.provider || 'google-apps-script',
          message: data.message,
          devOtp: null
        };
      } catch (err) {
        lastErr = err;
        if (!getServerBaseUrl() && !hasRealEmailJsConfig()) throw err;
      }
    }

    const baseUrl = getServerBaseUrl();
    if (baseUrl && !workerEmailDisabled) {
      try {
        const res = await fetchWithTimeout(`${baseUrl}/api/otp/send`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          if (data.fallback === 'emailjs') {
            workerEmailDisabled = true;
          }
          throw new Error(data.error || 'Could not send OTP to Gmail.');
        }
        if (data.challengeToken) {
          serverOtpChallengeMap.set(email, data.challengeToken);
        }
        return {
          ok: true,
          mode: 'server-otp',
          email: data.email || email,
          provider: data.provider,
          message: data.message,
          devOtp: data.devOtp || null
        };
      } catch (err) {
        lastErr = err;
        if (!hasRealEmailJsConfig()) throw err;
      }
    }

    if (hasRealEmailJsConfig()) {
      return sendViaEmailJs(email, customerName);
    }

    throw lastErr || new Error('No Email OTP provider is configured in firebase-config.js.');
  }

  async function verifyEmailOtp(rawEmail, code, activeMode) {
    const email = normalizeEmail(rawEmail);
    const cleanCode = String(code || '').trim();
    if (!email || !/^\d{6}$/.test(cleanCode)) {
      throw new Error('Please enter a valid email and 6-digit OTP code.');
    }

    if (activeMode === 'emailjs-otp') {
      return verifyViaEmailJs(email, cleanCode);
    }

    const gasUrl = getAppsScriptUrl();
    if ((activeMode === 'gas-otp' || !activeMode) && gasUrl) {
      const data = await postToAppsScript(gasUrl, { action: 'verify', email, code: cleanCode });
      return {
        ok: true,
        mode: 'gas-otp',
        email: data.email || email,
        verificationToken: data.verificationToken,
        firebaseIdToken: null
      };
    }

    const baseUrl = getServerBaseUrl();
    if ((activeMode === 'server-otp' || !activeMode) && baseUrl) {
      const challengeToken = serverOtpChallengeMap.get(email) || '';
      const res = await fetchWithTimeout(`${baseUrl}/api/otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code: cleanCode, challengeToken })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Incorrect OTP code.');
      }
      serverOtpChallengeMap.delete(email);
      let firebaseIdToken = null;
      if (data.firebaseCustomToken && hasRealFirebaseConfig()) {
        try {
          const { auth, mod } = await ensureFirebaseAuth();
          if (mod.signInWithCustomToken) {
            const cred = await mod.signInWithCustomToken(auth, data.firebaseCustomToken);
            firebaseIdToken = await cred.user.getIdToken();
          }
        } catch {
          firebaseIdToken = null;
        }
      }
      return {
        ok: true,
        mode: 'server-otp',
        email: data.email || email,
        uid: data.uid || null,
        verificationToken: data.verificationToken,
        firebaseIdToken
      };
    }

    if (hasRealEmailJsConfig()) {
      return verifyViaEmailJs(email, cleanCode);
    }

    throw new Error('Email OTP provider is not configured.');
  }

  async function apiRequest(path, options = {}, cfSessionToken = '') {
    const baseUrl = getServerBaseUrl();
    if (!baseUrl) return null;
    const headers = { ...(options.headers || {}) };
    if (options.body && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    if (cfSessionToken) {
      headers.Authorization = `Bearer ${cfSessionToken}`;
    }
    const res = await fetchWithTimeout(`${baseUrl}${path}`, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      const err = new Error(data.error || `Cloudflare API error (${res.status}).`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  async function syncCloudSession(session) {
    if (!session || (!session.email && !session.phone)) return null;
    let firebaseIdToken = session.firebaseIdToken || '';
    if (!firebaseIdToken && firebaseAuth?.currentUser?.getIdToken) {
      try {
        firebaseIdToken = await firebaseAuth.currentUser.getIdToken();
      } catch {
        firebaseIdToken = '';
      }
    }
    if (!firebaseIdToken && !session.verificationToken && session.authMode !== 'email-otp') {
      return null;
    }
    const provider = session.authMode === 'email-otp' ? 'emailjs-otp' : session.authMode;
    return apiRequest('/api/auth/session', {
      method: 'POST',
      body: JSON.stringify({
        provider,
        name: session.name || '',
        email: session.email || '',
        firebaseIdToken: firebaseIdToken || undefined,
        verificationToken: session.verificationToken || undefined
      })
    });
  }

  function fetchCloudWorkspace(cfSessionToken) {
    return cfSessionToken ? apiRequest('/api/workspace', { method: 'GET' }, cfSessionToken) : Promise.resolve(null);
  }

  function saveCloudBookmarks(cfSessionToken, bookmarks) {
    return cfSessionToken
      ? apiRequest('/api/workspace/bookmarks', { method: 'PUT', body: JSON.stringify({ bookmarks }) }, cfSessionToken)
      : Promise.resolve(null);
  }

  function createCloudProject(cfSessionToken, project) {
    return cfSessionToken
      ? apiRequest('/api/workspace/projects', { method: 'POST', body: JSON.stringify(project) }, cfSessionToken)
      : Promise.resolve(null);
  }

  function deleteCloudProject(cfSessionToken, id) {
    return cfSessionToken
      ? apiRequest(`/api/workspace/projects/${encodeURIComponent(id)}`, { method: 'DELETE' }, cfSessionToken)
      : Promise.resolve(null);
  }

  function saveCloudEstimate(cfSessionToken, estimate) {
    return apiRequest('/api/estimates', { method: 'POST', body: JSON.stringify(estimate) }, cfSessionToken || '');
  }

  async function submitContactToServer(payload) {
    const gasUrl = getAppsScriptUrl();
    if (gasUrl && payload.verificationToken) {
      return postToAppsScript(gasUrl, { action: 'contact', ...payload });
    }

    return apiRequest(
      '/api/contact',
      { method: 'POST', body: JSON.stringify(payload) },
      payload?.cfSessionToken || ''
    );
  }

  const ACCOUNTS_STORAGE_KEY = 'kgp_customer_accounts_v1';
  const waOtpStore = new Map();

  function normalizePhone(rawInput) {
    const cleaned = String(rawInput || '').replace(/[\s()-]/g, '');
    if (/^\+[1-9]\d{7,14}$/.test(cleaned)) return cleaned;
    if (/^[6-9]\d{9}$/.test(cleaned)) return `+91${cleaned}`;
    return null;
  }

  async function hashPassword(password, salt, iterations = 100000) {
    if (window.crypto?.subtle) {
      const enc = new TextEncoder();
      const keyMaterial = await window.crypto.subtle.importKey(
        'raw',
        enc.encode(password),
        'PBKDF2',
        false,
        ['deriveBits']
      );
      const bits = await window.crypto.subtle.deriveBits(
        { name: 'PBKDF2', salt: enc.encode(salt), iterations, hash: 'SHA-256' },
        keyMaterial,
        256
      );
      return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, '0')).join('');
    }
    return sha256Hex(`${salt}:${password}`);
  }

  function constantTimeEqual(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
      return false;
    }
    let diff = 0;
    for (let i = 0; i < a.length; i += 1) {
      diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }
    return diff === 0;
  }

  function loadAccountsMap() {
    try {
      const raw = localStorage.getItem(ACCOUNTS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function saveAccountsMap(map) {
    try {
      localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(map));
    } catch {
      // Ignore restricted storage environments
    }
  }

  async function registerWithPassword(rawName, rawEmail, password) {
    const name = String(rawName || '').trim();
    const email = normalizeEmail(rawEmail);
    if (!name) throw new Error('Please enter your full name.');
    if (!email) throw new Error('Please enter a valid Gmail or email address.');
    if (typeof password !== 'string' || password.length < 6) {
      throw new Error('Personal password must be at least 6 characters.');
    }

    const accounts = loadAccountsMap();
    if (accounts[email]) {
      throw new Error('This Gmail already has a password account. Switch to "Login" tab.');
    }

    const salt = generateSalt();
    const hash = await hashPassword(password, salt);
    accounts[email] = { name, email, salt, hash, updatedAt: new Date().toISOString() };
    saveAccountsMap(accounts);
    return { ok: true, mode: 'password', name, email };
  }

  async function loginWithPassword(rawEmail, password) {
    const email = normalizeEmail(rawEmail);
    if (!email) throw new Error('Please enter a valid Gmail or email address.');
    if (typeof password !== 'string' || !password) {
      throw new Error('Please enter your personal password.');
    }

    const accounts = loadAccountsMap();
    const record = accounts[email];
    if (!record) {
      throw new Error('No account found for this Gmail. Tap "Create Account" first.');
    }

    const candidateHash = await hashPassword(password, record.salt);
    if (candidateHash !== record.hash) {
      throw new Error('Incorrect password. Please try again.');
    }

    return { ok: true, mode: 'password', name: record.name, email };
  }

  const SEC_ACCOUNTS_KEY = 'kgp_sec_accounts_v2';
  const SEC_PBKDF2_ITERS = 210000;
  const SEC_MAX_ATTEMPTS = 5;
  const SEC_LOCKOUT_MS = 15 * 60 * 1000;

  function loadSecAccountsMap() {
    try {
      const raw = localStorage.getItem(SEC_ACCOUNTS_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function saveSecAccountsMap(map) {
    try {
      localStorage.setItem(SEC_ACCOUNTS_KEY, JSON.stringify(map));
    } catch {
      // Ignore storage errors
    }
  }

  function evaluatePasswordStrength(rawPassword) {
    const pw = typeof rawPassword === 'string' ? rawPassword : '';
    const checks = {
      length: pw.length >= 8,
      upper: /[A-Z]/.test(pw),
      lower: /[a-z]/.test(pw),
      number: /[0-9]/.test(pw),
      symbol: /[^A-Za-z0-9]/.test(pw)
    };
    const score = Object.values(checks).filter(Boolean).length;
    const valid = checks.length && checks.upper && checks.lower && checks.number && checks.symbol;
    let label = 'Too Weak';
    if (valid && pw.length >= 12) label = 'Very Strong';
    else if (valid) label = 'Strong';
    else if (score >= 3) label = 'Fair';
    else if (pw.length > 0) label = 'Weak';
    return { valid, score, label, checks };
  }

  function formatLockoutRemaining(ms) {
    const totalSec = Math.max(1, Math.ceil(ms / 1000));
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
  }

  function toBase64Url(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i += 1) {
      bin += String.fromCharCode(bytes[i]);
    }
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  function fromBase64Url(str) {
    const padded = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const bin = atob(padded + '='.repeat(padLen));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  }

  function isBiometricSupported() {
    return Boolean(
      typeof window !== 'undefined' &&
      window.PublicKeyCredential &&
      window.navigator?.credentials?.create &&
      window.navigator?.credentials?.get
    );
  }

  function hasAnySecureAccount() {
    return Object.keys(loadSecAccountsMap()).length > 0;
  }

  function hasBiometricForPhone(rawPhone) {
    const phone = normalizePhone(rawPhone);
    if (!phone) return false;
    const rec = loadSecAccountsMap()[phone];
    return Boolean(rec && rec.biometricCredId);
  }

  function getAccountSecurityInfo(rawPhone) {
    const phone = normalizePhone(rawPhone);
    if (!phone) return null;
    const rec = loadSecAccountsMap()[phone];
    if (!rec) return null;
    return {
      phone: rec.phone,
      name: rec.name,
      hasBiometric: Boolean(rec.biometricCredId),
      blockedCount: Number(rec.blockedCount || 0),
      lastLoginAt: rec.lastLoginAt || null
    };
  }

  async function registerSecureAccount(rawName, rawPhone, password) {
    const name = String(rawName || '').trim();
    const phone = normalizePhone(rawPhone);
    const strength = evaluatePasswordStrength(password);

    if (!name) throw new Error('Please enter your full name.');
    if (!phone) throw new Error('Enter a valid 10-digit WhatsApp / mobile number.');
    if (!strength.valid) {
      throw new Error('Password must be 8+ chars with uppercase (A-Z), lowercase (a-z), number (0-9), and symbol (@#$!).');
    }

    const accounts = loadSecAccountsMap();
    if (accounts[phone]) {
      throw new Error('An account for this mobile number already exists. Switch to "Secure Login".');
    }

    const salt = generateSalt();
    const hash = await hashPassword(password, salt, SEC_PBKDF2_ITERS);
    const nowIso = new Date().toISOString();

    accounts[phone] = {
      name,
      phone,
      salt,
      hash,
      iterations: SEC_PBKDF2_ITERS,
      failedAttempts: 0,
      lockedUntil: 0,
      blockedCount: 0,
      biometricCredId: null,
      createdAt: nowIso,
      lastLoginAt: nowIso
    };
    saveSecAccountsMap(accounts);
    return {
      ok: true,
      mode: 'secure-password',
      name,
      phone,
      hasBiometric: false,
      blockedCount: 0,
      lastLoginAt: nowIso
    };
  }

  async function loginSecureAccount(rawPhone, password) {
    const phone = normalizePhone(rawPhone);
    if (!phone) throw new Error('Enter a valid 10-digit WhatsApp / mobile number.');
    if (typeof password !== 'string' || !password) {
      throw new Error('Please enter your password.');
    }

    const accounts = loadSecAccountsMap();
    const rec = accounts[phone];
    if (!rec) {
      throw new Error('No secure account found for this number. Create one first.');
    }

    const now = Date.now();
    if (rec.lockedUntil && now < Number(rec.lockedUntil)) {
      const rem = formatLockoutRemaining(Number(rec.lockedUntil) - now);
      throw new Error(`Security lock active after 5 wrong attempts. Try again in ${rem}.`);
    }

    if (rec.lockedUntil && now >= Number(rec.lockedUntil)) {
      rec.lockedUntil = 0;
      rec.failedAttempts = 0;
    }

    const iters = Number(rec.iterations) || SEC_PBKDF2_ITERS;
    const candidateHash = await hashPassword(password, rec.salt, iters);
    if (!constantTimeEqual(candidateHash, rec.hash)) {
      rec.failedAttempts = Number(rec.failedAttempts || 0) + 1;
      if (rec.failedAttempts >= SEC_MAX_ATTEMPTS) {
        rec.lockedUntil = now + SEC_LOCKOUT_MS;
        rec.failedAttempts = 0;
        rec.blockedCount = Number(rec.blockedCount || 0) + 1;
        saveSecAccountsMap(accounts);
        throw new Error('Too many wrong passwords (5/5). Account locked for 15 minutes for security.');
      }
      saveSecAccountsMap(accounts);
      const left = SEC_MAX_ATTEMPTS - rec.failedAttempts;
      throw new Error(`Incorrect password. ${left} attempt${left === 1 ? '' : 's'} remaining before 15m lock.`);
    }

    const nowIso = new Date().toISOString();
    rec.failedAttempts = 0;
    rec.lockedUntil = 0;
    rec.lastLoginAt = nowIso;
    saveSecAccountsMap(accounts);

    return {
      ok: true,
      mode: 'secure-password',
      name: rec.name,
      phone: rec.phone,
      hasBiometric: Boolean(rec.biometricCredId),
      blockedCount: Number(rec.blockedCount || 0),
      lastLoginAt: nowIso
    };
  }

  async function registerBiometricForPhone(rawPhone) {
    if (!isBiometricSupported()) {
      throw new Error('Fingerprint / Face Lock is not supported in this browser.');
    }
    const phone = normalizePhone(rawPhone);
    if (!phone) throw new Error('Valid mobile number required.');

    const accounts = loadSecAccountsMap();
    const rec = accounts[phone];
    if (!rec) throw new Error('Account not found.');

    const challenge = new Uint8Array(32);
    window.crypto.getRandomValues(challenge);
    const userIdBytes = new TextEncoder().encode(phone);

    const credential = await window.navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: 'Krushna Narayan Gujar Patil Portal' },
        user: {
          id: userIdBytes,
          name: phone,
          displayName: rec.name || phone
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 }
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required'
        },
        timeout: 60000
      }
    });

    if (!credential || !credential.rawId) {
      throw new Error('Fingerprint / Face registration was cancelled.');
    }

    rec.biometricCredId = toBase64Url(new Uint8Array(credential.rawId));
    saveSecAccountsMap(accounts);
    return { ok: true, phone: rec.phone, biometricEnabled: true };
  }

  async function loginWithBiometric(rawPhone) {
    if (!isBiometricSupported()) {
      throw new Error('Fingerprint / Face Lock is not supported in this browser.');
    }
    const phone = normalizePhone(rawPhone);
    if (!phone) throw new Error('Enter your registered mobile number first.');

    const accounts = loadSecAccountsMap();
    const rec = accounts[phone];
    if (!rec) {
      throw new Error('No account found for this number. Create an account first.');
    }
    const now = Date.now();
    if (rec.lockedUntil && now < Number(rec.lockedUntil)) {
      const rem = formatLockoutRemaining(Number(rec.lockedUntil) - now);
      throw new Error(`Security lock active. Try again in ${rem}.`);
    }
    if (!rec.biometricCredId) {
      throw new Error('Fingerprint / Face Lock is not enabled for this number yet. Login with password once, then enable it inside Security Center.');
    }

    const challenge = new Uint8Array(32);
    window.crypto.getRandomValues(challenge);
    const assertion = await window.navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: [
          {
            id: fromBase64Url(rec.biometricCredId),
            type: 'public-key'
          }
        ],
        userVerification: 'required',
        timeout: 60000
      }
    });

    if (!assertion) {
      throw new Error('Biometric verification failed.');
    }

    const nowIso = new Date().toISOString();
    rec.failedAttempts = 0;
    rec.lockedUntil = 0;
    rec.lastLoginAt = nowIso;
    saveSecAccountsMap(accounts);

    return {
      ok: true,
      mode: 'biometric-passkey',
      name: rec.name,
      phone: rec.phone,
      hasBiometric: true,
      blockedCount: Number(rec.blockedCount || 0),
      lastLoginAt: nowIso
    };
  }

  function hasAnyPasswordAccount() {
    return Object.keys(loadAccountsMap()).length > 0;
  }

  const WA_ACCOUNTS_STORAGE_KEY = 'kgp_wa_accounts_v1';

  function loadWaAccountsMap() {
    try {
      const raw = localStorage.getItem(WA_ACCOUNTS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function saveWaAccountsMap(map) {
    try {
      localStorage.setItem(WA_ACCOUNTS_STORAGE_KEY, JSON.stringify(map));
    } catch {
      // Ignore storage errors
    }
  }

  async function enterWithWhatsAppAccount(rawName, rawPhone, rawPassword) {
    const name = String(rawName || '').trim();
    const phone = normalizePhone(rawPhone);
    const password = String(rawPassword || '');

    if (!name) throw new Error('Please enter your full name.');
    if (!phone) throw new Error('Enter a valid 10-digit WhatsApp number (e.g. 98XXXXXXXX).');
    if (password && password.length < 4) {
      throw new Error('Optional password must be at least 4 characters (or leave blank).');
    }

    const accounts = loadWaAccountsMap();
    const existing = accounts[phone];

    if (existing && existing.hash) {
      if (!password) {
        throw new Error('This WhatsApp number is password-protected. Please enter your password.');
      }
      const candidateHash = await hashPassword(password, existing.salt);
      if (candidateHash !== existing.hash) {
        throw new Error('Incorrect password for this WhatsApp number.');
      }
      if (name && existing.name !== name) {
        existing.name = name;
        existing.updatedAt = new Date().toISOString();
        saveWaAccountsMap(accounts);
      }
      return { ok: true, mode: 'wa-instant', name: existing.name || name, phone, hasPassword: true };
    }

    const record = { name, phone, updatedAt: new Date().toISOString() };
    if (password) {
      const salt = generateSalt();
      record.salt = salt;
      record.hash = await hashPassword(password, salt);
    }
    accounts[phone] = record;
    saveWaAccountsMap(accounts);
    return { ok: true, mode: 'wa-instant', name, phone, hasPassword: Boolean(password) };
  }

  function createDirectWhatsAppChallenge(rawPhone, customerName) {
    const phone = normalizePhone(rawPhone);
    if (!phone) {
      throw new Error('Enter a valid 10-digit WhatsApp number or E.164 format (+91...).');
    }

    const existing = waOtpStore.get(phone);
    if (existing && Date.now() - existing.lastSentAt < RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((RESEND_COOLDOWN_MS - (Date.now() - existing.lastSentAt)) / 1000);
      throw new Error(`Please wait ${waitSec}s before requesting another WhatsApp OTP.`);
    }

    const code = generateSixDigitOtp();
    const salt = generateSalt();
    const record = {
      salt,
      hash: null,
      pendingCode: code,
      expiresAt: Date.now() + OTP_TTL_MS,
      lastSentAt: Date.now(),
      attempts: 0
    };
    waOtpStore.set(phone, record);

    sha256Hex(`${salt}:${phone}:${code}`)
      .then((hash) => {
        if (waOtpStore.get(phone) === record) {
          record.hash = hash;
          delete record.pendingCode;
        }
      })
      .catch(() => {});

    const waMsg = encodeURIComponent(
      `Hi Krushna, I am ${customerName || 'a visitor'} (${phone}). My portal verification OTP code is: ${code}`
    );
    return {
      ok: true,
      mode: 'wa-direct',
      phone,
      code,
      directWaUrl: `https://wa.me/919673911067?text=${waMsg}`,
      message: `Opening WhatsApp (+919673911067) with code ${code}. Send the message there, then enter ${code} below.`
    };
  }

  async function sendWhatsAppOtp(rawPhone, customerName) {
    const phone = normalizePhone(rawPhone);
    if (!phone) {
      throw new Error('Enter a valid 10-digit WhatsApp number or E.164 format (+91...).');
    }

    const baseUrl = getServerBaseUrl();
    if (baseUrl) {
      try {
        const res = await fetchWithTimeout(`${baseUrl}/api/whatsapp/send`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone, name: customerName || '' })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.ok) {
          return {
            ok: true,
            mode: 'wa-server',
            phone,
            directWaUrl: null,
            message: data.message || `WhatsApp OTP sent to ${phone}.`
          };
        }
      } catch {
        // Fall through to WhatsApp Direct Verify when server WhatsApp API is not configured
      }
    }

    return createDirectWhatsAppChallenge(phone, customerName);
  }

  async function verifyWhatsAppOtp(rawPhone, code, activeMode) {
    const phone = normalizePhone(rawPhone);
    const cleanCode = String(code || '').trim();
    if (!phone || !/^\d{6}$/.test(cleanCode)) {
      throw new Error('Please enter a valid phone number and 6-digit WhatsApp OTP.');
    }

    if (activeMode === 'wa-server') {
      const baseUrl = getServerBaseUrl();
      if (!baseUrl) throw new Error('WhatsApp OTP server not reachable.');
      const res = await fetchWithTimeout(`${baseUrl}/api/whatsapp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, code: cleanCode })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Invalid WhatsApp OTP.');
      }
      return { ok: true, mode: 'wa-server', phone };
    }

    const record = waOtpStore.get(phone);
    if (!record) {
      throw new Error('No active WhatsApp OTP found. Please request one first.');
    }
    if (Date.now() > record.expiresAt) {
      waOtpStore.delete(phone);
      throw new Error('WhatsApp OTP expired. Please request a new code.');
    }
    if (record.attempts >= MAX_VERIFY_ATTEMPTS) {
      waOtpStore.delete(phone);
      throw new Error('Too many wrong attempts. Please request a new code.');
    }

    if (record.hash) {
      const candidateHash = await sha256Hex(`${record.salt}:${phone}:${cleanCode}`);
      if (candidateHash !== record.hash) {
        record.attempts += 1;
        throw new Error('Incorrect WhatsApp OTP code.');
      }
    } else if (cleanCode !== record.pendingCode) {
      record.attempts += 1;
      throw new Error('Incorrect WhatsApp OTP code.');
    }

    waOtpStore.delete(phone);
    return { ok: true, mode: 'wa-direct', phone };
  }

  function getActiveModeLabel() {
    const hasFb = hasRealFirebaseConfig();
    const hasGas = Boolean(getAppsScriptUrl());
    const hasSrv = Boolean(getServerBaseUrl());
    const hasEj = hasRealEmailJsConfig();
    if (hasFb && (hasGas || hasSrv || hasEj)) return 'Cloudflare D1 + Gmail Auth Ready';
    if (hasGas) return 'Google OTP Server Ready';
    if (hasSrv) return 'Cloudflare D1 + Workers Ready';
    if (hasEj) return 'Gmail OTP Ready (EmailJS)';
    if (hasFb) return 'Gmail Login Ready';
    return 'Direct Email Mode';
  }

  window.OtpVerifier = {
    normalizeEmail,
    normalizePhone,
    hasRealFirebaseConfig,
    hasRealEmailJsConfig,
    getAppsScriptUrl,
    getServerBaseUrl,
    getAssistantServerUrl,
    getActiveModeLabel,
    signInWithGmail,
    checkGmailRedirectResult,
    signOutGmail,
    signUpFirebaseEmail,
    signInFirebaseEmail,
    sendFirebaseVerificationEmail,
    reloadFirebaseVerification,
    resetFirebasePassword,
    sendFirebaseEmailLink,
    completeFirebaseEmailLink,
    sendEmailOtp,
    verifyEmailOtp,
    registerWithPassword,
    loginWithPassword,
    hasAnyPasswordAccount,
    evaluatePasswordStrength,
    isBiometricSupported,
    hasAnySecureAccount,
    hasBiometricForPhone,
    getAccountSecurityInfo,
    registerSecureAccount,
    loginSecureAccount,
    registerBiometricForPhone,
    loginWithBiometric,
    enterWithWhatsAppAccount,
    createDirectWhatsAppChallenge,
    sendWhatsAppOtp,
    verifyWhatsAppOtp,
    submitContactToServer,
    syncCloudSession,
    fetchCloudWorkspace,
    saveCloudBookmarks,
    createCloudProject,
    deleteCloudProject,
    saveCloudEstimate
  };
})();
