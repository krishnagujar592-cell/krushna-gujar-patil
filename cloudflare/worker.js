import {
  constantTimeEqual,
  generateSixDigitOtp,
  hashPasswordPbkdf2,
  randomHex,
  sha256Hex,
  signHmacToken,
  verifyHmacToken
} from './lib/crypto.js';
import { handleAssistantRequest } from './lib/assistant.js';

const OTP_EXPIRY_MS = 5 * 60 * 1000;
const RESEND_COOLDOWN_SEC = 30;
const MAX_VERIFY_ATTEMPTS = 5;
const VERIFIED_TOKEN_TTL_MS = 15 * 60 * 1000;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const PW_LOCKOUT_MS = 15 * 60 * 1000;
const PROTECTED_PROVIDERS = new Set(['google-gmail', 'firebase-email', 'firebase-email-link', 'cf-password']);

const ALLOWED_ORIGINS = [
  'https://krushna-gujar-patil.krishnagujar592.workers.dev',
  'https://krishnagujar592-cell.github.io',
  'https://website-prosonal.web.app',
  'https://website-prosonal.firebaseapp.com',
  'https://krushna-gujar-patil.pages.dev'
];

function isAllowedOrigin(origin) {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  if (/^https:\/\/[a-z0-9-]+\.pages\.dev$/i.test(origin)) return true;
  if (/^https:\/\/[a-z0-9-]+\.krishnagujar592\.workers\.dev$/i.test(origin)) return true;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true;
  return false;
}

function buildCorsHeaders(request) {
  const origin = request.headers.get('Origin') || '';
  const headers = {
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin'
  };
  if (isAllowedOrigin(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  } else {
    headers['Access-Control-Allow-Origin'] = '*';
  }
  return headers;
}

function jsonResponse(request, status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...buildCorsHeaders(request)
    }
  });
}

const jsonOk = (req, payload) => jsonResponse(req, 200, payload);
const jsonError = (req, status, error, extra = {}) =>
  jsonResponse(req, status, { ok: false, error, ...extra });

function normalizeEmail(raw) {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test(cleaned) || cleaned.length > 254) {
    return null;
  }
  return cleaned;
}

function normalizePhone(raw) {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[\s()-]/g, '');
  if (/^\+[1-9]\d{7,14}$/.test(cleaned)) return cleaned;
  if (/^[6-9]\d{9}$/.test(cleaned)) return `+91${cleaned}`;
  return null;
}

function sanitizeText(raw, maxLen = 500) {
  return String(raw || '').trim().slice(0, maxLen);
}

function escapeHtml(str) {
  return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function getEmailProviderName(env) {
  if (env.BREVO_API_KEY) return 'brevo-https';
  if (env.RESEND_API_KEY) return 'resend-https';
  return 'none';
}

async function sendHttpEmail(env, { to, subject, text, html, replyTo, fromName = 'Krushna Gujar Patil' }) {
  const owner = (env.OWNER_EMAIL || 'krushnagujar55@gmail.com').trim();
  if (env.BREVO_API_KEY) {
    const payload = {
      sender: { name: fromName, email: (env.BREVO_SENDER_EMAIL || owner).trim() },
      to: [{ email: to }],
      subject,
      textContent: text,
      htmlContent: html
    };
    if (replyTo) payload.replyTo = { email: replyTo };
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': env.BREVO_API_KEY.trim(),
        'Content-Type': 'application/json',
        accept: 'application/json'
      },
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      const msg = (await res.text().catch(() => '')).trim();
      throw new Error(`Brevo error (${res.status}): ${msg || 'Failed to send email'}`);
    }
    return 'brevo-https';
  }

  if (env.RESEND_API_KEY) {
    const payload = {
      from: `${fromName} <${(env.RESEND_FROM_EMAIL || 'onboarding@resend.dev').trim()}>`,
      to: [to],
      subject,
      text,
      html
    };
    if (replyTo) payload.reply_to = replyTo;
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY.trim()}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      const msg = (await res.text().catch(() => '')).trim();
      throw new Error(`Resend error (${res.status}): ${msg || 'Failed to send email'}`);
    }
    return 'resend-https';
  }

  return null;
}

async function verifyFirebaseIdToken(env, idToken, expectedEmail = null) {
  const apiKey = env.FIREBASE_WEB_API_KEY;
  if (!apiKey || typeof idToken !== 'string' || !idToken.trim()) return null;

  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: idToken.trim() })
    }
  );
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  const user = data?.users?.[0];
  if (!user || typeof user.email !== 'string') return null;

  const normalized = normalizeEmail(user.email);
  if (!normalized) return null;
  if (expectedEmail && normalized !== expectedEmail) return null;

  return {
    uid: user.localId || null,
    email: normalized,
    name: sanitizeText(user.displayName || normalized.split('@')[0], 80),
    emailVerified: Boolean(user.emailVerified)
  };
}

async function issueCfSessionToken(env, { accountKey, email, phone, name, authProvider, verifiedTier }) {
  return signHmacToken(
    {
      kind: 'cf-session',
      accountKey,
      email: email || null,
      phone: phone || null,
      name,
      authProvider,
      verifiedTier,
      expiresAt: Date.now() + SESSION_TTL_MS
    },
    env.OTP_SECRET
  );
}

async function requireCfSession(request, env) {
  const auth = request.headers.get('Authorization') || '';
  const match = auth.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  const parsed = await verifyHmacToken(match[1].trim(), env.OTP_SECRET);
  if (!parsed || parsed.kind !== 'cf-session' || !parsed.accountKey) return null;
  return parsed;
}

async function upsertUserByEmail(db, { email, name, authProvider, emailVerified, firebaseUid }) {
  const now = new Date().toISOString();
  const existing = await db
    .prepare('SELECT id, name, email_verified, firebase_uid FROM users WHERE email = ?1')
    .bind(email)
    .first();

  if (existing) {
    const nextName = name || existing.name;
    const nextVerified = existing.email_verified ? 1 : (emailVerified ? 1 : 0);
    const nextUid = firebaseUid || existing.firebase_uid || null;
    await db
      .prepare(
        `UPDATE users
         SET name = ?1, auth_provider = ?2, email_verified = ?3, firebase_uid = ?4, updated_at = ?5, last_login_at = ?5
         WHERE id = ?6`
      )
      .bind(nextName, authProvider, nextVerified, nextUid, now, existing.id)
      .run();
    return { id: existing.id, email, name: nextName, emailVerified: Boolean(nextVerified) };
  }

  const id = `usr-${randomHex(10)}`;
  await db
    .prepare(
      `INSERT INTO users (id, email, name, auth_provider, email_verified, firebase_uid, created_at, updated_at, last_login_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7, ?7)`
    )
    .bind(id, email, name || email.split('@')[0], authProvider, emailVerified ? 1 : 0, firebaseUid || null, now)
    .run();
  return { id, email, name: name || email.split('@')[0], emailVerified: Boolean(emailVerified) };
}

async function handleHealth(request, env) {
  let d1Ready = false;
  try {
    if (env.DB) {
      await env.DB.prepare('SELECT 1 AS ok').first();
      d1Ready = true;
    }
  } catch {
    d1Ready = false;
  }
  return jsonOk(request, {
    ok: true,
    platform: 'cloudflare-workers',
    database: d1Ready ? 'd1-ready' : 'unavailable',
    kv: Boolean(env.CACHE_KV),
    ai: Boolean(env.AI || env.GEMINI_API_KEY),
    emailProvider: getEmailProviderName(env),
    firebaseVerifyEnabled: Boolean(env.FIREBASE_WEB_API_KEY)
  });
}

async function handleOtpSend(request, env) {
  const providerName = getEmailProviderName(env);
  if (providerName === 'none') {
    return jsonError(
      request,
      503,
      'Worker email provider not set yet; using EmailJS fallback.',
      { fallback: 'emailjs' }
    );
  }

  const body = await request.json().catch(() => null);
  const email = normalizeEmail(body?.email);
  if (!email) {
    return jsonError(request, 400, 'Enter a valid Gmail / email address.');
  }

  const cooldownKey = `otp:cooldown:${email}`;
  if (env.CACHE_KV && (await env.CACHE_KV.get(cooldownKey))) {
    return jsonError(request, 429, `Please wait ${RESEND_COOLDOWN_SEC}s before requesting another OTP.`);
  }

  const code = generateSixDigitOtp();
  const nonce = randomHex(12);
  const expiresAt = Date.now() + OTP_EXPIRY_MS;
  const otpHash = await sha256Hex(`${env.OTP_SECRET}:${email}:${nonce}:${code}`);

  const subject = `${code} is your verification OTP — Krushna Gujar Patil`;
  const text = `Hello,\n\nYour 6-digit verification OTP is: ${code}\nThis code expires in 5 minutes.\n\n— Krushna Gujar Patil`;
  const html = `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#faf3e8;color:#1e1510;border-radius:14px;border:1px solid #e4d4be;">
    <h2 style="margin:0 0 8px;color:#7a492e;">Krushna Gujar Patil</h2>
    <p style="margin:0 0 16px;color:#694e3f;font-size:14px;">Email Verification Code</p>
    <div style="background:#fffbf5;border:1px solid #dcc7ad;border-radius:10px;padding:18px;text-align:center;margin-bottom:16px;">
      <span style="font-size:30px;font-weight:800;letter-spacing:6px;">${code}</span>
    </div>
    <p style="margin:0;font-size:13px;color:#694e3f;">Valid for 5 minutes.</p>
  </div>`;

  try {
    const provider = await sendHttpEmail(env, { to: email, subject, text, html });
    if (env.CACHE_KV) {
      await Promise.all([
        env.CACHE_KV.put(cooldownKey, '1', { expirationTtl: RESEND_COOLDOWN_SEC }),
        env.CACHE_KV.put(
          `otp:challenge:${nonce}`,
          JSON.stringify({ email, otpHash, expiresAt, attempts: 0 }),
          { expirationTtl: Math.ceil(OTP_EXPIRY_MS / 1000) }
        )
      ]);
    }
    const challengeToken = await signHmacToken(
      { kind: 'otp-challenge', email, nonce, expiresAt, otpHash },
      env.OTP_SECRET
    );
    return jsonOk(request, {
      ok: true,
      provider,
      email,
      challengeToken,
      message: `6-digit OTP sent to ${email} via Cloudflare (${provider}). Check Inbox or Spam.`
    });
  } catch (err) {
    return jsonError(request, 503, err?.message || 'Failed to send OTP email.');
  }
}

async function handleOtpVerify(request, env) {
  const body = await request.json().catch(() => null);
  const email = normalizeEmail(body?.email);
  const code = sanitizeText(body?.code, 12);
  const challengeToken = sanitizeText(body?.challengeToken, 2000);
  const name = sanitizeText(body?.name, 80);

  if (!email || !/^\d{6}$/.test(code)) {
    return jsonError(request, 400, 'Valid email address and 6-digit OTP are required.');
  }

  const parsed = await verifyHmacToken(challengeToken, env.OTP_SECRET);
  if (!parsed || parsed.kind !== 'otp-challenge' || parsed.email !== email) {
    return jsonError(request, 400, 'Invalid or expired OTP session. Please request a new OTP.');
  }

  const kvKey = `otp:challenge:${parsed.nonce}`;
  let kvState = null;
  if (env.CACHE_KV) {
    if (await env.CACHE_KV.get(`otp:used:${parsed.nonce}`)) {
      return jsonError(request, 400, 'This OTP was already used. Please request a new OTP.');
    }
    kvState = await env.CACHE_KV.get(kvKey, 'json').catch(() => null);
    if (kvState && Number(kvState.attempts || 0) >= MAX_VERIFY_ATTEMPTS) {
      await Promise.all([
        env.CACHE_KV.delete(kvKey),
        env.CACHE_KV.put(`otp:used:${parsed.nonce}`, '1', { expirationTtl: 600 })
      ]);
      return jsonError(request, 429, 'Too many wrong attempts. Request a new OTP.');
    }
  }

  const candidateHash = await sha256Hex(`${env.OTP_SECRET}:${email}:${parsed.nonce}:${code}`);
  if (!constantTimeEqual(candidateHash, parsed.otpHash)) {
    if (env.CACHE_KV && kvState) {
      kvState.attempts = Number(kvState.attempts || 0) + 1;
      await env.CACHE_KV.put(kvKey, JSON.stringify(kvState), { expirationTtl: 300 }).catch(() => {});
    }
    return jsonError(request, 401, 'Incorrect OTP code.');
  }

  if (env.CACHE_KV) {
    await Promise.all([
      env.CACHE_KV.delete(kvKey),
      env.CACHE_KV.put(`otp:used:${parsed.nonce}`, '1', { expirationTtl: 600 })
    ]);
  }

  const user = await upsertUserByEmail(env.DB, {
    email,
    name: name || email.split('@')[0],
    authProvider: 'cloudflare-otp',
    emailVerified: true,
    firebaseUid: null
  });

  const verificationToken = await signHmacToken(
    { kind: 'verified-email', email, expiresAt: Date.now() + VERIFIED_TOKEN_TTL_MS },
    env.OTP_SECRET
  );
  const cfSessionToken = await issueCfSessionToken(env, {
    accountKey: email,
    email,
    name: user.name,
    authProvider: 'cloudflare-otp',
    verifiedTier: 'strong'
  });

  return jsonOk(request, { ok: true, email, user, verificationToken, cfSessionToken });
}

async function handleAuthSession(request, env) {
  const body = await request.json().catch(() => null);
  const firebaseIdToken = sanitizeText(body?.firebaseIdToken, 4000);
  const verificationToken = sanitizeText(body?.verificationToken, 2000);
  const provider = sanitizeText(body?.provider, 40);
  const requestedEmail = normalizeEmail(body?.email);
  const requestedName = sanitizeText(body?.name, 80);

  if (firebaseIdToken) {
    const fbUser = await verifyFirebaseIdToken(env, firebaseIdToken, requestedEmail);
    if (!fbUser) {
      return jsonError(request, 401, 'Could not verify Google/Firebase session.');
    }
    const authProvider = provider === 'google-gmail' ? 'google-gmail' : (provider || 'firebase-email');
    const user = await upsertUserByEmail(env.DB, {
      email: fbUser.email,
      name: requestedName || fbUser.name,
      authProvider,
      emailVerified: fbUser.emailVerified,
      firebaseUid: fbUser.uid
    });
    const cfSessionToken = await issueCfSessionToken(env, {
      accountKey: user.email,
      email: user.email,
      name: user.name,
      authProvider,
      verifiedTier: 'strong'
    });
    return jsonOk(request, { ok: true, user, cfSessionToken });
  }

  if (verificationToken) {
    const parsed = await verifyHmacToken(verificationToken, env.OTP_SECRET);
    if (!parsed || parsed.kind !== 'verified-email') {
      return jsonError(request, 401, 'Verification token expired or invalid.');
    }
    const user = await upsertUserByEmail(env.DB, {
      email: parsed.email,
      name: requestedName || parsed.email.split('@')[0],
      authProvider: 'cloudflare-otp',
      emailVerified: true,
      firebaseUid: null
    });
    const cfSessionToken = await issueCfSessionToken(env, {
      accountKey: user.email,
      email: user.email,
      name: user.name,
      authProvider: 'cloudflare-otp',
      verifiedTier: 'strong'
    });
    return jsonOk(request, { ok: true, user, cfSessionToken });
  }

  if (provider === 'emailjs-otp' && requestedEmail) {
    const existing = await env.DB
      .prepare('SELECT id, auth_provider, password_hash FROM users WHERE email = ?1')
      .bind(requestedEmail)
      .first();

    if (existing && (existing.password_hash || PROTECTED_PROVIDERS.has(existing.auth_provider))) {
      return jsonError(
        request,
        403,
        'This Gmail uses Google Sign-In or Password protection; sign in with that method to sync saved workspace.',
        { protectedAccount: true }
      );
    }

    const user = await upsertUserByEmail(env.DB, {
      email: requestedEmail,
      name: requestedName || requestedEmail.split('@')[0],
      authProvider: 'emailjs-otp',
      emailVerified: false,
      firebaseUid: null
    });
    const cfSessionToken = await issueCfSessionToken(env, {
      accountKey: user.email,
      email: user.email,
      name: user.name,
      authProvider: 'emailjs-otp',
      verifiedTier: 'otp-client'
    });
    return jsonOk(request, { ok: true, user, cfSessionToken });
  }

  return jsonError(request, 400, 'Valid authentication proof is required.');
}

async function handleCloudRegister(request, env) {
  const body = await request.json().catch(() => null);
  const name = sanitizeText(body?.name, 80);
  const email = normalizeEmail(body?.email);
  const password = typeof body?.password === 'string' ? body.password : '';

  if (name.length < 2 || !email) {
    return jsonError(request, 400, 'Valid name and Gmail/email are required.');
  }
  if (password.length < 8) {
    return jsonError(request, 400, 'Password must be at least 8 characters.');
  }

  const existing = await env.DB
    .prepare('SELECT id FROM users WHERE email = ?1')
    .bind(email)
    .first();
  if (existing) {
    return jsonError(request, 409, 'An account for this Gmail already exists. Please login.');
  }

  const salt = randomHex(16);
  const iterations = 100000;
  const passwordHash = await hashPasswordPbkdf2(password, salt, iterations);
  const id = `usr-${randomHex(10)}`;
  const now = new Date().toISOString();

  await env.DB
    .prepare(
      `INSERT INTO users (id, email, name, auth_provider, email_verified, password_salt, password_hash, password_iterations, created_at, updated_at, last_login_at)
       VALUES (?1, ?2, ?3, 'cf-password', 0, ?4, ?5, ?6, ?7, ?7, ?7)`
    )
    .bind(id, email, name, salt, passwordHash, iterations, now)
    .run();

  const user = { id, email, name, emailVerified: false };
  const cfSessionToken = await issueCfSessionToken(env, {
    accountKey: email,
    email,
    name,
    authProvider: 'cf-password',
    verifiedTier: 'strong'
  });

  return jsonOk(request, { ok: true, user, cfSessionToken });
}

async function handleCloudLogin(request, env) {
  const body = await request.json().catch(() => null);
  const email = normalizeEmail(body?.email);
  const password = typeof body?.password === 'string' ? body.password : '';

  if (!email || !password) {
    return jsonError(request, 400, 'Email and password are required.');
  }

  const rec = await env.DB
    .prepare(
      `SELECT id, email, name, email_verified, password_salt, password_hash, password_iterations, failed_attempts, locked_until, blocked_count
       FROM users WHERE email = ?1`
    )
    .bind(email)
    .first();

  if (!rec || !rec.password_hash || !rec.password_salt) {
    return jsonError(request, 401, 'Invalid email or password (or account uses Google Sign-In).');
  }

  const nowMs = Date.now();
  if (rec.locked_until && nowMs < Number(rec.locked_until)) {
    const mins = Math.ceil((Number(rec.locked_until) - nowMs) / 60000);
    return jsonError(request, 429, `Account temporarily locked after failed attempts. Try again in ~${mins} min.`);
  }

  const candidateHash = await hashPasswordPbkdf2(password, rec.password_salt, Number(rec.password_iterations || 100000));
  if (!constantTimeEqual(candidateHash, rec.password_hash)) {
    const attempts = Number(rec.failed_attempts || 0) + 1;
    if (attempts >= MAX_VERIFY_ATTEMPTS) {
      await env.DB
        .prepare('UPDATE users SET failed_attempts = 0, locked_until = ?1, blocked_count = blocked_count + 1 WHERE id = ?2')
        .bind(nowMs + PW_LOCKOUT_MS, rec.id)
        .run();
      return jsonError(request, 429, 'Too many wrong attempts (5/5). Account locked for 15 minutes.');
    }
    await env.DB.prepare('UPDATE users SET failed_attempts = ?1 WHERE id = ?2').bind(attempts, rec.id).run();
    return jsonError(request, 401, 'Incorrect password.');
  }

  const nowIso = new Date().toISOString();
  await env.DB
    .prepare('UPDATE users SET failed_attempts = 0, locked_until = 0, last_login_at = ?1, updated_at = ?1 WHERE id = ?2')
    .bind(nowIso, rec.id)
    .run();

  const user = {
    id: rec.id,
    email: rec.email,
    name: rec.name,
    emailVerified: Boolean(rec.email_verified)
  };
  const cfSessionToken = await issueCfSessionToken(env, {
    accountKey: rec.email,
    email: rec.email,
    name: rec.name,
    authProvider: 'cf-password',
    verifiedTier: 'strong'
  });

  return jsonOk(request, { ok: true, user, cfSessionToken });
}

async function handleGetWorkspace(request, env) {
  const session = await requireCfSession(request, env);
  if (!session) return jsonError(request, 401, 'Unauthorized session.');

  const [bookmarkRes, projectRes] = await Promise.all([
    env.DB
      .prepare('SELECT project_id FROM customer_bookmarks WHERE account_key = ?1 ORDER BY created_at ASC')
      .bind(session.accountKey)
      .all(),
    env.DB
      .prepare(
        `SELECT id, title, category, budget, notes, created_at AS createdAt
         FROM custom_projects WHERE account_key = ?1 ORDER BY created_at DESC LIMIT 100`
      )
      .bind(session.accountKey)
      .all()
  ]);

  return jsonOk(request, {
    ok: true,
    accountKey: session.accountKey,
    bookmarks: (bookmarkRes.results || []).map((r) => r.project_id),
    customProjects: projectRes.results || []
  });
}

async function handlePutBookmarks(request, env) {
  const session = await requireCfSession(request, env);
  if (!session) return jsonError(request, 401, 'Unauthorized session.');

  const body = await request.json().catch(() => null);
  const rawList = Array.isArray(body?.bookmarks) ? body.bookmarks : null;
  if (!rawList) return jsonError(request, 400, 'bookmarks array is required.');

  const cleaned = [...new Set(rawList.map((v) => sanitizeText(v, 64)).filter(Boolean))].slice(0, 50);
  const now = new Date().toISOString();

  const statements = [
    env.DB.prepare('DELETE FROM customer_bookmarks WHERE account_key = ?1').bind(session.accountKey),
    ...cleaned.map((pid) =>
      env.DB
        .prepare('INSERT INTO customer_bookmarks (account_key, project_id, created_at) VALUES (?1, ?2, ?3)')
        .bind(session.accountKey, pid, now)
    )
  ];

  await env.DB.batch(statements);
  return jsonOk(request, { ok: true, bookmarks: cleaned });
}

async function handleCreateProject(request, env) {
  const session = await requireCfSession(request, env);
  if (!session) return jsonError(request, 401, 'Unauthorized session.');

  const body = await request.json().catch(() => null);
  const id = sanitizeText(body?.id, 80) || `${Date.now()}-${randomHex(4)}`;
  const title = sanitizeText(body?.title, 120);
  const category = sanitizeText(body?.category || 'Website', 60);
  const budget = sanitizeText(body?.budget || '', 80);
  const notes = sanitizeText(body?.notes || '', 1200);
  const createdAt = sanitizeText(body?.createdAt, 40) || new Date().toISOString();

  if (!title || !notes) {
    return jsonError(request, 400, 'Project title and notes are required.');
  }

  await env.DB
    .prepare(
      `INSERT INTO custom_projects (id, account_key, title, category, budget, notes, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
       ON CONFLICT(id) DO UPDATE SET
         title = excluded.title,
         category = excluded.category,
         budget = excluded.budget,
         notes = excluded.notes
       WHERE custom_projects.account_key = excluded.account_key`
    )
    .bind(id, session.accountKey, title, category, budget, notes, createdAt)
    .run();

  return jsonOk(request, {
    ok: true,
    project: { id, title, category, budget, notes, createdAt }
  });
}

async function handleDeleteProject(request, env, projectId) {
  const session = await requireCfSession(request, env);
  if (!session) return jsonError(request, 401, 'Unauthorized session.');

  const cleanId = decodeURIComponent(sanitizeText(projectId, 100));
  if (!cleanId) return jsonError(request, 400, 'Missing project id.');

  await env.DB
    .prepare('DELETE FROM custom_projects WHERE id = ?1 AND account_key = ?2')
    .bind(cleanId, session.accountKey)
    .run();

  return jsonOk(request, { ok: true, id: cleanId });
}

async function handleSaveEstimate(request, env) {
  const session = await requireCfSession(request, env);
  const body = await request.json().catch(() => null);
  const platform = sanitizeText(body?.platform, 80);
  const features = sanitizeText(body?.features || '', 400);
  const speed = sanitizeText(body?.speed || 'Standard', 60);
  const priceRange = sanitizeText(body?.priceRange, 80);
  const days = Math.max(1, Math.min(365, Number(body?.days || 7)));

  if (!platform || !priceRange) {
    return jsonError(request, 400, 'Platform and price range are required.');
  }

  const id = `est-${randomHex(8)}`;
  const now = new Date().toISOString();
  await env.DB
    .prepare(
      `INSERT INTO estimator_quotes (id, account_key, platform, features, speed, price_range, days, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`
    )
    .bind(id, session?.accountKey || null, platform, features, speed, priceRange, days, now)
    .run();

  return jsonOk(request, { ok: true, id });
}

async function handleContact(request, env, ctx) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  if (env.CACHE_KV) {
    const rlKey = `contact:rl:${ip}`;
    const count = Number((await env.CACHE_KV.get(rlKey)) || 0);
    if (count >= 12) {
      return jsonError(request, 429, 'Too many inquiries submitted briefly. Please wait a minute.');
    }
    ctx.waitUntil(env.CACHE_KV.put(rlKey, String(count + 1), { expirationTtl: 120 }).catch(() => {}));
  }

  const body = await request.json().catch(() => null);
  const name = sanitizeText(body?.name, 80);
  const email = normalizeEmail(body?.email);
  const phone = normalizePhone(body?.phone) || sanitizeText(body?.phone, 24) || null;
  const type = sanitizeText(body?.type || 'Website', 60);
  const message = sanitizeText(body?.message, 2500);
  const firebaseIdToken = sanitizeText(body?.firebaseIdToken, 4000);
  const verificationToken = sanitizeText(body?.verificationToken, 2000);

  if (!name || (!email && !phone) || !message) {
    return jsonError(request, 400, 'Name, contact email/phone, and project details are required.');
  }

  const session = await requireCfSession(request, env);
  let verifiedVia = '';

  if (session && (!email || session.accountKey === email || session.phone === phone)) {
    verifiedVia = `cloudflare-${session.authProvider}`;
  } else if (firebaseIdToken && email) {
    const fb = await verifyFirebaseIdToken(env, firebaseIdToken, email);
    if (fb) verifiedVia = 'firebase-auth';
  } else if (verificationToken && email) {
    const parsed = await verifyHmacToken(verificationToken, env.OTP_SECRET);
    if (parsed?.kind === 'verified-email' && parsed.email === email) {
      verifiedVia = 'cloudflare-otp';
    }
  }

  if (!verifiedVia) {
    verifiedVia = 'portal-inquiry';
  }

  const now = new Date().toISOString();
  const country = request.cf?.country || '';
  const result = await env.DB
    .prepare(
      `INSERT INTO contact_inquiries (name, email, phone, project_type, message, verified_via, cf_country, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`
    )
    .bind(name, email, phone, type, message, verifiedVia, country, now)
    .run();

  const ownerEmail = (env.OWNER_EMAIL || 'krushnagujar55@gmail.com').trim();
  if (getEmailProviderName(env) !== 'none') {
    const subject = `[Portfolio Inquiry] ${type} — ${name}`;
    const text = `New inquiry saved in Cloudflare D1:\n\nName: ${name}\nEmail: ${email || 'N/A'}\nPhone: ${phone || 'N/A'}\nType: ${type}\nVerified Via: ${verifiedVia}\n\n${message}`;
    ctx.waitUntil(
      sendHttpEmail(env, {
        to: ownerEmail,
        replyTo: email || undefined,
        fromName: 'Portfolio Contact',
        subject,
        text,
        html: `<pre style="font-family:system-ui,sans-serif;white-space:pre-wrap;">${escapeHtml(text)}</pre>`
      }).catch(() => {})
    );
  }

  return jsonOk(request, {
    ok: true,
    inquiryId: result.meta?.last_row_id || null,
    verifiedVia,
    storedIn: 'cloudflare-d1',
    message: 'Inquiry saved cleanly in Cloudflare D1 database!'
  });
}

async function handleSalonBooking(request, env) {
  const body = await request.json().catch(() => null);
  const customerName = sanitizeText(body?.name, 80);
  const phone = normalizePhone(body?.phone) || sanitizeText(body?.phone, 24);
  const service = sanitizeText(body?.service, 80);
  const stylist = sanitizeText(body?.stylist || 'Any', 80);
  const bookingDate = sanitizeText(body?.date, 20);
  const bookingTime = sanitizeText(body?.time, 20);
  const notes = sanitizeText(body?.notes || '', 240);

  if (!customerName || !phone || !service || !bookingDate || !bookingTime) {
    return jsonError(request, 400, 'Customer name, phone, service, date, and time are required.');
  }

  const now = new Date().toISOString();
  const result = await env.DB
    .prepare(
      `INSERT INTO salon_bookings (customer_name, phone, service, stylist, booking_date, booking_time, notes, status, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 'confirmed', ?8)`
    )
    .bind(customerName, phone, service, stylist, bookingDate, bookingTime, notes, now)
    .run();

  return jsonOk(request, {
    ok: true,
    bookingId: result.meta?.last_row_id || null,
    storedIn: 'cloudflare-d1'
  });
}

async function handleSalonSlots(request, env) {
  const url = new URL(request.url);
  const date = sanitizeText(url.searchParams.get('date'), 20);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return jsonError(request, 400, 'Valid date (YYYY-MM-DD) is required.');
  }

  const rows = await env.DB
    .prepare('SELECT booking_time FROM salon_bookings WHERE booking_date = ?1')
    .bind(date)
    .all();

  return jsonOk(request, {
    ok: true,
    date,
    bookedTimes: (rows.results || []).map((r) => r.booking_time)
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname } = url;

    if (pathname.startsWith('/api/') && request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: buildCorsHeaders(request) });
    }

    if (pathname === '/api/health' && request.method === 'GET') {
      return handleHealth(request, env);
    }
    if (pathname === '/api/otp/send' && request.method === 'POST') {
      return handleOtpSend(request, env);
    }
    if (pathname === '/api/otp/verify' && request.method === 'POST') {
      return handleOtpVerify(request, env);
    }
    if (pathname === '/api/auth/session' && request.method === 'POST') {
      return handleAuthSession(request, env);
    }
    if (pathname === '/api/auth/register' && request.method === 'POST') {
      return handleCloudRegister(request, env);
    }
    if (pathname === '/api/auth/login' && request.method === 'POST') {
      return handleCloudLogin(request, env);
    }
    if (pathname === '/api/workspace' && request.method === 'GET') {
      return handleGetWorkspace(request, env);
    }
    if (pathname === '/api/workspace/bookmarks' && request.method === 'PUT') {
      return handlePutBookmarks(request, env);
    }
    if (pathname === '/api/workspace/projects' && request.method === 'POST') {
      return handleCreateProject(request, env);
    }
    if (pathname.startsWith('/api/workspace/projects/') && request.method === 'DELETE') {
      const id = pathname.slice('/api/workspace/projects/'.length);
      return handleDeleteProject(request, env, id);
    }
    if (pathname === '/api/estimates' && request.method === 'POST') {
      return handleSaveEstimate(request, env);
    }
    if (pathname === '/api/contact' && request.method === 'POST') {
      return handleContact(request, env, ctx);
    }
    if (pathname === '/api/salon/bookings' && request.method === 'POST') {
      return handleSalonBooking(request, env);
    }
    if (pathname === '/api/salon/slots' && request.method === 'GET') {
      return handleSalonSlots(request, env);
    }
    if (pathname === '/api/assistant' && request.method === 'POST') {
      return handleAssistantRequest(request, env, ctx, { jsonOk, jsonError });
    }

    if (pathname.startsWith('/api/')) {
      return jsonError(request, 404, 'API route not found.');
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response('Static assets binding not configured.', { status: 404 });
  }
};
