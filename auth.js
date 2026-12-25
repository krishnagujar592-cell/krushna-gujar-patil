/* ============================================================
   Krushna Portfolio — Auth module (login / signup / dashboard)
   Firebase Auth v11 (modular, CDN). No secrets are stored here:
   the Firebase web config is public by design and is protected
   by Firebase Authorized Domains + API key restrictions.
   ============================================================ */

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendEmailVerification,
  sendPasswordResetEmail,
  updateProfile,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

/* ---------------- config ---------------- */

const firebaseConfig = window.APP_OTP_CONFIG && window.APP_OTP_CONFIG.firebaseConfig;
const page = document.body.dataset.page || "login";
const SITE_SESSION_KEY = "kgp_session_v4";
const SESSION_MINUTES = 15;
const ALLOWED_NEXT = new Set(["dashboard.html", "index.html"]);

if (!firebaseConfig || !firebaseConfig.apiKey) {
  showAlert("Firebase config missing. Please check firebase-config.js.", "err");
  throw new Error("Missing Firebase config");
}

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
auth.languageCode = "en";

const CONTINUE_URL = new URL("dashboard.html?verify=1", window.location.href).href;

/* ---------------- tiny DOM helpers ---------------- */

function $(id) {
  return document.getElementById(id);
}

function showAlert(message, kind) {
  const box = $("authAlert");
  if (!box) return;
  box.textContent = message || "";
  box.className = "auth-alert" + (kind ? " is-" + kind : "");
  box.hidden = !message;
}

function hideAlert() {
  showAlert("", "");
}

function setBusy(button, busy, busyText, idleText) {
  if (!button) return;
  if (busy) {
    button.dataset.idleText = button.textContent;
    button.disabled = true;
    if (busyText) button.textContent = busyText;
  } else {
    button.disabled = false;
    button.textContent = idleText || button.dataset.idleText || button.textContent;
  }
}

function safeNext() {
  try {
    const raw = new URLSearchParams(window.location.search).get("next") || "";
    const clean = raw.split("?")[0].split("#")[0].trim();
    if (ALLOWED_NEXT.has(clean)) return clean;
  } catch (_) {
    /* ignore */
  }
  return "dashboard.html";
}

function goTo(url) {
  window.location.replace(url);
}

/* ---------------- validation ---------------- */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;

function isValidEmail(value) {
  return EMAIL_RE.test(String(value || "").trim()) && String(value).length <= 254;
}

function passwordChecks(pw) {
  const value = String(pw || "");
  return {
    length: value.length >= 8,
    letter: /[a-z]/.test(value) && /[A-Z]/.test(value),
    number: /[0-9]/.test(value),
    symbol: /[^A-Za-z0-9]/.test(value),
    long: value.length >= 12
  };
}

function passwordScore(pw) {
  const c = passwordChecks(pw);
  let score = 0;
  if (c.length) score++;
  if (c.letter) score++;
  if (c.number) score++;
  if (c.symbol) score++;
  if (c.long && score === 4) score = 4;
  return score;
}

function isStrong(pw) {
  const c = passwordChecks(pw);
  return c.length && c.letter && c.number && c.symbol;
}

/* ---------------- friendly errors ---------------- */

function mapError(error) {
  const code = error && error.code ? error.code : "";
  switch (code) {
    case "auth/invalid-email":
      return "That email address does not look right.";
    case "auth/missing-password":
      return "Please enter your password.";
    case "auth/weak-password":
      return "Password is too weak. Use at least 8 characters with upper & lower case, a number and a symbol.";
    case "auth/email-already-in-use":
      return "This email already has an account. Try logging in or reset the password.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Email or password is incorrect.";
    case "auth/user-disabled":
      return "This account has been disabled. Contact the site owner.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a few minutes and try again.";
    case "auth/network-request-failed":
      return "Network problem. Check your internet connection and try again.";
    case "auth/popup-blocked":
      return "Popup was blocked. Allow popups or use the redirect method.";
    case "auth/popup-closed-by-user":
      return "Google sign-in was closed before finishing.";
    case "auth/cancelled-popup-request":
      return "Another sign-in is already in progress.";
    case "auth/unauthorized-domain":
      return "This domain is not authorised in Firebase Auth. Add it under Authentication → Settings → Authorized domains.";
    case "auth/operation-not-allowed":
      return "This sign-in method is disabled in the Firebase console.";
    case "auth/requires-recent-login":
      return "Please sign in again to continue.";
    default:
      return (error && error.message) ? error.message : "Something went wrong. Please try again.";
  }
}

/* ---------------- site session bridge ---------------- */

function syncFirebaseSessionToCloudflare(user, session) {
  const cfg = (window.APP_OTP_CONFIG && window.APP_OTP_CONFIG.otpServerUrl) || "";
  const host = window.location.hostname || "";
  const baseUrl =
    host.endsWith(".workers.dev") || host.endsWith(".pages.dev")
      ? window.location.origin
      : cfg.trim().replace(/\/+$/, "");
  if (!baseUrl || !user || typeof user.getIdToken !== "function") return;

  user
    .getIdToken()
    .then((firebaseIdToken) =>
      fetch(`${baseUrl}/api/auth/session`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: session.authMode,
          name: session.name,
          email: session.email,
          firebaseIdToken
        })
      })
    )
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (data && data.ok && data.cfSessionToken) {
        try {
          const updated = { ...session, cfSessionToken: data.cfSessionToken };
          localStorage.setItem(SITE_SESSION_KEY, JSON.stringify(updated));
        } catch (_) {
          /* ignore storage restrictions */
        }
      }
    })
    .catch(() => {
      /* non-blocking background D1 sync */
    });
}

function writeSiteSession(user, mode) {
  try {
    const email = user.email || "";
    const name = (user.displayName || email.split("@")[0] || "Customer").trim();
    const session = {
      name,
      email,
      authMode: mode,
      accountKey: email,
      emailVerified: Boolean(user.emailVerified),
      expiresAt: Date.now() + SESSION_MINUTES * 60 * 1000
    };
    localStorage.setItem(SITE_SESSION_KEY, JSON.stringify(session));
    syncFirebaseSessionToCloudflare(user, session);
  } catch (_) {
    /* storage may be blocked; Firebase auth still works */
  }
}

function clearSiteSession() {
  try {
    localStorage.removeItem(SITE_SESSION_KEY);
  } catch (_) {
    /* ignore */
  }
}

/* ---------------- Google ---------------- */

async function signInWithGoogle() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  await setPersistence(auth, browserLocalPersistence);
  try {
    const result = await signInWithPopup(auth, provider);
    return result.user;
  } catch (error) {
    const code = error && error.code ? error.code : "";
    const canRedirect =
      code === "auth/popup-blocked" ||
      code === "auth/operation-not-supported-in-this-environment" ||
      code === "auth/popup-closed-by-user";
    if (canRedirect) {
      await signInWithRedirect(auth, provider);
      return null;
    }
    throw error;
  }
}

/* Start redirect-result handling on every page (popup fallback). */
let redirectResolved = false;
const redirectPromise = getRedirectResult(auth)
  .then((result) => {
    if (result && result.user) {
      writeSiteSession(result.user, "google-gmail");
      if (page === "login" || page === "signup") goTo(safeNext());
    }
  })
  .catch((error) => {
    if (page === "login") showAlert(mapError(error), "err");
  })
  .finally(() => {
    redirectResolved = true;
  });

/* ---------------- login page ---------------- */

function initLoginPage() {
  const form = $("loginForm");
  const email = $("loginEmail");
  const password = $("loginPassword");
  const remember = $("rememberMe");
  const submit = $("loginSubmit");
  const googleBtn = $("googleBtn");
  const forgotBtn = $("forgotBtn");
  const resetBox = $("resetForm");
  const resetForm = resetBox;
  const resetEmail = $("resetEmail");
  const resetSubmit = $("resetSubmit");
  const togglePw = $("togglePassword");

  const params = new URLSearchParams(window.location.search);
  if (params.get("verify") === "1") {
    showAlert("Account created. Check your inbox (and Spam) for the verification link, then log in.", "ok");
  } else if (params.get("reset") === "1") {
    showAlert("Password updated. Log in with your new password.", "ok");
  } else if (params.get("out") === "1") {
    showAlert("You have been signed out safely.", "ok");
  }

  togglePw?.addEventListener("click", () => {
    const visible = password.type === "text";
    password.type = visible ? "password" : "text";
    togglePw.textContent = visible ? "Show" : "Hide";
    togglePw.setAttribute("aria-label", visible ? "Show password" : "Hide password");
  });

  googleBtn?.addEventListener("click", async () => {
    hideAlert();
    setBusy(googleBtn, true, "Opening Google…");
    try {
      const user = await signInWithGoogle();
      if (user) {
        writeSiteSession(user, "google-gmail");
        goTo(safeNext());
      }
    } catch (error) {
      showAlert(mapError(error), "err");
      setBusy(googleBtn, false);
    }
  });

  forgotBtn?.addEventListener("click", () => {
    if (!resetBox) return;
    const open = resetBox.hidden;
    resetBox.hidden = !open;
    forgotBtn.textContent = open ? "Close reset" : "Forgot password?";
    if (open && resetEmail) resetEmail.value = email.value.trim();
  });

  resetForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    hideAlert();
    const target = resetEmail.value.trim();
    if (!isValidEmail(target)) {
      showAlert("Enter a valid email address for the reset link.", "err");
      return;
    }
    setBusy(resetSubmit, true, "Sending…");
    try {
      await sendPasswordResetEmail(auth, target, {
        url: new URL("login.html?reset=1", window.location.href).href
      });
      showAlert("If this email has an account, a password reset link is on its way. Check Inbox and Spam.", "ok");
      resetBox.hidden = true;
      forgotBtn.textContent = "Forgot password?";
    } catch (error) {
      if (error && error.code === "auth/user-not-found") {
        showAlert("If this email has an account, a password reset link is on its way.", "ok");
      } else {
        showAlert(mapError(error), "err");
      }
    } finally {
      setBusy(resetSubmit, false);
    }
  });

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    hideAlert();
    const mail = email.value.trim();
    const pw = password.value;

    if (!isValidEmail(mail)) {
      showAlert("Please enter a valid email address.", "err");
      email.focus();
      return;
    }
    if (!pw) {
      showAlert("Please enter your password.", "err");
      password.focus();
      return;
    }

    setBusy(submit, true, "Signing in…");
    try {
      await setPersistence(auth, remember && remember.checked ? browserLocalPersistence : browserSessionPersistence);
      const credential = await signInWithEmailAndPassword(auth, mail, pw);
      const user = credential.user;
      writeSiteSession(user, "firebase-email");
      if (user.emailVerified) {
        goTo(safeNext());
      } else {
        goTo("dashboard.html?verify=1");
      }
    } catch (error) {
      showAlert(mapError(error), "err");
      setBusy(submit, false);
    }
  });

  redirectPromise.then(() => {
    onAuthStateChanged(auth, (user) => {
      if (!redirectResolved) return;
      if (user && !new URLSearchParams(window.location.search).get("stay")) {
        goTo(safeNext());
      }
    });
  });
}

/* ---------------- signup page ---------------- */

function initSignupPage() {
  let signupCompleted = false;
  const form = $("signupForm");
  const nameInput = $("signupName");
  const email = $("signupEmail");
  const password = $("signupPassword");
  const confirm = $("signupConfirm");
  const submit = $("signupSubmit");
  const googleBtn = $("googleBtn");
  const togglePw = $("togglePassword");
  const meter = $("pwMeter");
  const strengthLabel = $("pwStrength");
  const ruleLen = $("ruleLen");
  const ruleLetter = $("ruleLetter");
  const ruleNumber = $("ruleNumber");
  const ruleSymbol = $("ruleSymbol");
  const successBox = $("signupSuccess");
  const termsBox = $("signupTerms");
  const successMail = $("signupSuccessMail");

  function paintStrength() {
    const checks = passwordChecks(password.value);
    if (ruleLen) ruleLen.classList.toggle("pass", checks.length);
    if (ruleLetter) ruleLetter.classList.toggle("pass", checks.letter);
    if (ruleNumber) ruleNumber.classList.toggle("pass", checks.number);
    if (ruleSymbol) ruleSymbol.classList.toggle("pass", checks.symbol);

    const score = passwordScore(password.value);
    const pct = [0, 25, 50, 75, 100][score] || 0;
    if (meter) {
      meter.style.width = pct + "%";
      meter.dataset.score = String(score);
    }
    if (strengthLabel) {
      strengthLabel.textContent = ["Too weak", "Weak", "Fair", "Good", "Strong"][score] || "Too weak";
    }
  }

  password?.addEventListener("input", paintStrength);
  paintStrength();

  togglePw?.addEventListener("click", () => {
    const visible = password.type === "text";
    password.type = visible ? "password" : "text";
    togglePw.textContent = visible ? "Show" : "Hide";
  });

  googleBtn?.addEventListener("click", async () => {
    hideAlert();
    setBusy(googleBtn, true, "Opening Google…");
    try {
      const user = await signInWithGoogle();
      if (user) {
        writeSiteSession(user, "google-gmail");
        if (user.emailVerified) {
          goTo("dashboard.html");
        } else {
          goTo("dashboard.html?verify=1");
        }
      }
    } catch (error) {
      showAlert(mapError(error), "err");
      setBusy(googleBtn, false);
    }
  });

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    hideAlert();

    const displayName = nameInput.value.trim();
    const mail = email.value.trim();
    const pw = password.value;

    if (displayName.length < 2) {
      showAlert("Please enter your full name (at least 2 characters).", "err");
      nameInput.focus();
      return;
    }
    if (!isValidEmail(mail)) {
      showAlert("Please enter a valid email address.", "err");
      email.focus();
      return;
    }
    if (!isStrong(pw)) {
      showAlert("Password must be 8+ characters with upper & lower case, a number and a symbol.", "err");
      password.focus();
      return;
    }
    if (pw !== confirm.value) {
      showAlert("Passwords do not match.", "err");
      confirm.focus();
      return;
    }
    if (termsBox && !termsBox.checked) {
      showAlert("Please tick the privacy checkbox to continue.", "err");
      termsBox.focus();
      return;
    }

    setBusy(submit, true, "Creating account…");
    try {
      await setPersistence(auth, browserLocalPersistence);
      const credential = await createUserWithEmailAndPassword(auth, mail, pw);
      const user = credential.user;

      try {
        await updateProfile(user, { displayName });
      } catch (_) {
        /* name is optional for auth */
      }

      let mailSent = true;
      try {
        await sendEmailVerification(user, { url: CONTINUE_URL, handleCodeInApp: false });
      } catch (_) {
        mailSent = false;
      }

      signupCompleted = true;
      clearSiteSession();
      await signOut(auth);

      if (successBox) {
        form.hidden = true;
        successBox.hidden = false;
        if (successMail) successMail.textContent = mail;
        const note = $("signupMailNote");
        if (note) {
          note.textContent = mailSent
            ? "A verification link has been sent. Open it, then log in to unlock your dashboard."
            : "Account created, but the verification email could not be sent. Log in and press “Resend verification”.";
        }
      } else {
        goTo("login.html?verify=1");
      }
    } catch (error) {
      showAlert(mapError(error), "err");
      setBusy(submit, false);
    }
  });

  redirectPromise.then(() => {
    onAuthStateChanged(auth, (user) => {
      if (!redirectResolved || signupCompleted) return;
      if (user && !new URLSearchParams(window.location.search).get("stay")) {
        goTo("dashboard.html");
      }
    });
  });
}

/* ---------------- dashboard page ---------------- */

function initDashboardPage() {
  const loading = $("dashLoading");
  const content = $("dashContent");
  const avatar = $("dashAvatar");
  const nameEl = $("dashName");
  const mailEl = $("dashMail");
  const verifyBanner = $("verifyBanner");
  const verifyStatus = $("verifyStatus");
  const resendBtn = $("resendVerifyBtn");
  const refreshBtn = $("refreshVerifyBtn");
  const providerEl = $("dashProvider");
  const uidEl = $("dashUid");
  const lastSignInEl = $("dashLastSignIn");
  const logoutBtn = $("logoutBtn");
  const logoutBtn2 = $("logoutBtn2");

  function render(user) {
    if (loading) loading.hidden = true;
    if (content) content.hidden = false;

    const displayName = (user.displayName || (user.email || "").split("@")[0] || "Customer").trim();
    if (avatar) avatar.textContent = displayName.charAt(0).toUpperCase();
    if (nameEl) nameEl.textContent = displayName;
    if (mailEl) mailEl.textContent = user.email || "(no email)";

    const provider = (user.providerData && user.providerData[0] && user.providerData[0].providerId) || "password";
    if (providerEl) providerEl.textContent = provider === "google.com" ? "Google account" : "Email & password";

    if (uidEl) uidEl.textContent = user.uid;
    if (lastSignInEl && user.metadata && user.metadata.lastSignInTime) {
      lastSignInEl.textContent = user.metadata.lastSignInTime;
    }

    const verified = Boolean(user.emailVerified);
    if (verifyBanner) verifyBanner.hidden = verified;
    if (verifyStatus) {
      verifyStatus.textContent = verified
        ? "Email verified — full access unlocked."
        : "Your email is not verified yet.";
    }
    if (resendBtn) resendBtn.hidden = verified;
    if (refreshBtn) refreshBtn.hidden = verified;

    if (new URLSearchParams(window.location.search).get("verify") === "1" && !verified) {
      showAlert("Please verify your email to secure your account.", "");
    }
  }

  /* Never leave the visitor stuck on "Checking session…" if Firebase is slow. */
  setTimeout(() => {
    if (loading && !loading.hidden && content && content.hidden) {
      loading.textContent = "Could not reach Firebase. Check your internet connection and reload the page.";
    }
  }, 9000);

  function handleState(user) {
    if (!redirectResolved) return;
    if (!user) {
      goTo("login.html?next=dashboard.html");
      return;
    }
    writeSiteSession(user, providerIdOf(user));
    render(user);
  }

  function providerIdOf(user) {
    const pid = user.providerData && user.providerData[0] ? user.providerData[0].providerId : "";
    return pid === "google.com" ? "google-gmail" : "firebase-email";
  }

  resendBtn?.addEventListener("click", async () => {
    const user = auth.currentUser;
    if (!user) return;
    hideAlert();
    setBusy(resendBtn, true, "Sending…");
    try {
      await sendEmailVerification(user, { url: CONTINUE_URL, handleCodeInApp: false });
      showAlert("Verification email sent to " + user.email + ". Check Inbox and Spam.", "ok");
    } catch (error) {
      showAlert(mapError(error), "err");
    } finally {
      setBusy(resendBtn, false);
    }
  });

  refreshBtn?.addEventListener("click", async () => {
    const user = auth.currentUser;
    if (!user) return;
    hideAlert();
    setBusy(refreshBtn, true, "Checking…");
    try {
      await user.reload();
      const fresh = auth.currentUser;
      if (fresh && fresh.emailVerified) {
        writeSiteSession(fresh, providerIdOf(fresh));
        render(fresh);
        showAlert("Email verified. Welcome!", "ok");
      } else {
        render(fresh || user);
        showAlert("Still not verified. Open the link in your email first, then press refresh.", "err");
      }
    } catch (error) {
      showAlert(mapError(error), "err");
    } finally {
      setBusy(refreshBtn, false);
    }
  });

  async function doLogout(btn) {
    setBusy(btn, true, "Signing out…");
    clearSiteSession();
    try {
      await signOut(auth);
    } catch (_) {
      /* ignore */
    }
    goTo("login.html?out=1");
  }

  logoutBtn?.addEventListener("click", () => doLogout(logoutBtn));
  logoutBtn2?.addEventListener("click", () => doLogout(logoutBtn2));

  redirectPromise.then(() => {
    onAuthStateChanged(auth, handleState);
  });
}

/* ---------------- boot ---------------- */

if (page === "login") initLoginPage();
else if (page === "signup") initSignupPage();
else if (page === "dashboard") initDashboardPage();
else showAlert("Unknown auth page.", "err");

/* Auto-apply the theme chosen on the main website. */
try {
  const savedTheme = localStorage.getItem("kgp-chocolate-theme");
  if (savedTheme) document.documentElement.setAttribute("data-theme", savedTheme);
} catch (_) {
  /* ignore */
}
