const crypto = require('node:crypto');
const cors = require('cors');
const express = require('express');
const nodemailer = require('nodemailer');
const admin = require('firebase-admin');
const { onRequest } = require('firebase-functions/v2/https');

if (!admin.apps.length) {
  admin.initializeApp();
}

const OTP_EXPIRY_MS = 5 * 60 * 1000;
const RESEND_COOLDOWN_MS = 30 * 1000;
const MAX_VERIFY_ATTEMPTS = 5;
const VERIFIED_TOKEN_TTL_MS = 15 * 60 * 1000;

const ephemeralOtpStore = new Map();
const usedNonces = new Set();

function getSecret() {
  return (process.env.OTP_SECRET || 'fallback-dev-secret-change-in-env').trim();
}

function getGmailCredentials() {
  const user = (process.env.GMAIL_USER || '').trim();
  const pass = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '').trim();
  return user && pass ? { user, pass } : null;
}

function normalizeEmail(rawEmail) {
  if (typeof rawEmail !== 'string') return null;
  const cleaned = rawEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned) || cleaned.length > 254) {
    return null;
  }
  return cleaned;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function signPayload(payloadObj) {
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto.createHmac('sha256', getSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySignedToken(token) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', getSecret()).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

function hashChallengeOtp(email, nonce, code) {
  return crypto
    .createHmac('sha256', getSecret())
    .update(`${email}:${nonce}:${code}`)
    .digest('hex');
}

function timingSafeHexEqual(hexA, hexB) {
  if (typeof hexA !== 'string' || typeof hexB !== 'string' || hexA.length !== hexB.length) {
    return false;
  }
  return crypto.timingSafeEqual(Buffer.from(hexA, 'utf8'), Buffer.from(hexB, 'utf8'));
}

function createTransporter() {
  const creds = getGmailCredentials();
  if (!creds) {
    throw new Error('Gmail SMTP credentials are missing in Firebase Functions .env.');
  }
  return {
    user: creds.user,
    transporter: nodemailer.createTransport({
      service: 'gmail',
      auth: { user: creds.user, pass: creds.pass }
    })
  };
}

async function sendGmailOtpEmail(recipientEmail, code) {
  const { user, transporter } = createTransporter();
  const subject = `${code} is your verification OTP — Krushna Narayan Gujar Patil`;
  const text = `Hello,\n\nYour 6-digit verification OTP is: ${code}\nThis code expires in 5 minutes.\n\nIf you did not request this, you can safely ignore this email.\n\n— Krushna Narayan Gujar Patil (App & Web Developer)`;
  const html = `
    <div style="font-family:system-ui,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#faf3e8;color:#1e1510;border-radius:14px;border:1px solid #e4d4be;">
      <h2 style="margin:0 0 6px;font-family:Georgia,serif;color:#7a492e;">Krushna Narayan Gujar Patil</h2>
      <p style="margin:0 0 16px;color:#694e3f;font-size:14px;">Firebase Cloud 6-Digit Gmail OTP Verification</p>
      <div style="background:#fffbf5;border:1px solid #dcc7ad;border-radius:10px;padding:18px;text-align:center;margin-bottom:16px;">
        <span style="font-size:32px;font-weight:800;letter-spacing:7px;color:#1e1510;">${code}</span>
      </div>
      <p style="margin:0;font-size:13px;color:#694e3f;">This OTP is valid for <strong>5 minutes</strong>. Enter it on the website to unlock your portal.</p>
    </div>
  `;

  await transporter.sendMail({
    from: `"Krushna Gujar Patil" <${user}>`,
    to: recipientEmail,
    subject,
    text,
    html
  });
}

async function notifyOwner(entry) {
  const { user, transporter } = createTransporter();
  const ownerEmail = (process.env.OWNER_EMAIL || user).trim();
  const subject = `[Portfolio Inquiry] ${entry.type} — ${entry.name}`;
  const text = [
    'New verified inquiry from your portfolio website:',
    '',
    `Name: ${entry.name}`,
    `Verified Gmail: ${entry.email}`,
    `Phone / WhatsApp: ${entry.phone || 'Not provided'}`,
    `Project Type: ${entry.type}`,
    `Verified Via: ${entry.verifiedVia}`,
    '',
    'Message:',
    entry.message
  ].join('\n');

  await transporter.sendMail({
    from: `"Portfolio Contact" <${user}>`,
    to: ownerEmail,
    replyTo: entry.email,
    subject,
    text,
    html: `<pre style="font-family:system-ui,sans-serif;white-space:pre-wrap;">${escapeHtml(text)}</pre>`
  });
}

async function createOptionalFirebaseCustomToken(email, displayName) {
  try {
    const auth = admin.auth();
    let userRecord;
    try {
      userRecord = await auth.getUserByEmail(email);
      if (!userRecord.emailVerified) {
        userRecord = await auth.updateUser(userRecord.uid, {
          emailVerified: true,
          ...(displayName && !userRecord.displayName ? { displayName } : {})
        });
      }
    } catch (lookupErr) {
      if (lookupErr?.code === 'auth/user-not-found') {
        userRecord = await auth.createUser({
          email,
          emailVerified: true,
          ...(displayName ? { displayName } : {})
        });
      } else {
        throw lookupErr;
      }
    }
    const customToken = await auth.createCustomToken(userRecord.uid);
    return { uid: userRecord.uid, customToken };
  } catch (err) {
    // Graceful fallback when signBlob IAM permission is unavailable on default SA
    console.warn('Optional Firebase custom token skipped:', err?.message || err);
    return { uid: null, customToken: null };
  }
}

const app = express();
app.use(cors({ origin: true }));
app.use(express.json({ limit: '64kb' }));

app.get(['/', '/api/health'], (_req, res) => {
  res.json({
    ok: true,
    provider: 'firebase-cloud-functions',
    region: 'asia-south1',
    emailConfigured: Boolean(getGmailCredentials())
  });
});

app.post('/api/otp/send', async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  if (!email) {
    return res.status(400).json({ ok: false, error: 'Please enter a valid Gmail or email address.' });
  }

  const existing = ephemeralOtpStore.get(email);
  if (existing && Date.now() - existing.lastSentAt < RESEND_COOLDOWN_MS) {
    const waitSec = Math.ceil((RESEND_COOLDOWN_MS - (Date.now() - existing.lastSentAt)) / 1000);
    return res.status(429).json({ ok: false, error: `Please wait ${waitSec}s before requesting another OTP.` });
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const nonce = crypto.randomBytes(12).toString('hex');
  const expiresAt = Date.now() + OTP_EXPIRY_MS;
  const otpHash = hashChallengeOtp(email, nonce, code);
  const challengeToken = signPayload({ kind: 'otp-challenge', email, nonce, expiresAt, otpHash });

  try {
    await sendGmailOtpEmail(email, code);
    ephemeralOtpStore.set(email, {
      nonce,
      otpHash,
      expiresAt,
      lastSentAt: Date.now(),
      attempts: 0
    });

    return res.json({
      ok: true,
      provider: 'firebase-gmail-smtp',
      email,
      challengeToken,
      message: `6-digit OTP sent to ${email} via Firebase Cloud Server. Check Inbox or Spam.`
    });
  } catch (err) {
    console.error('OTP send failed:', err);
    return res.status(503).json({
      ok: false,
      error: err?.message || 'Failed to send Gmail OTP from Firebase server.'
    });
  }
});

app.post('/api/otp/verify', async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  const challengeToken = typeof req.body?.challengeToken === 'string' ? req.body.challengeToken.trim() : '';
  const displayName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';

  if (!email || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ ok: false, error: 'Valid Gmail address and 6-digit OTP are required.' });
  }

  const localRecord = ephemeralOtpStore.get(email);
  let verified = false;
  let challengeNonce = null;

  if (challengeToken) {
    const parsed = verifySignedToken(challengeToken);
    if (!parsed || parsed.kind !== 'otp-challenge' || parsed.email !== email) {
      return res.status(400).json({ ok: false, error: 'Invalid OTP challenge token. Please request a new OTP.' });
    }
    if (usedNonces.has(parsed.nonce)) {
      return res.status(400).json({ ok: false, error: 'This OTP was already used. Please request a new OTP.' });
    }
    if (Date.now() > Number(parsed.expiresAt)) {
      return res.status(400).json({ ok: false, error: 'OTP expired (5 min limit). Please request a new OTP.' });
    }
    if (localRecord && localRecord.nonce === parsed.nonce && localRecord.attempts >= MAX_VERIFY_ATTEMPTS) {
      ephemeralOtpStore.delete(email);
      return res.status(429).json({ ok: false, error: 'Too many wrong attempts. Request a new OTP.' });
    }

    const candidateHash = hashChallengeOtp(email, parsed.nonce, code);
    if (!timingSafeHexEqual(candidateHash, parsed.otpHash)) {
      if (localRecord && localRecord.nonce === parsed.nonce) {
        localRecord.attempts += 1;
      }
      return res.status(401).json({ ok: false, error: 'Incorrect 6-digit OTP code.' });
    }
    verified = true;
    challengeNonce = parsed.nonce;
  } else if (localRecord) {
    if (Date.now() > localRecord.expiresAt) {
      ephemeralOtpStore.delete(email);
      return res.status(400).json({ ok: false, error: 'OTP expired. Please request a new OTP.' });
    }
    if (localRecord.attempts >= MAX_VERIFY_ATTEMPTS) {
      ephemeralOtpStore.delete(email);
      return res.status(429).json({ ok: false, error: 'Too many wrong attempts. Request a new OTP.' });
    }
    const candidateHash = hashChallengeOtp(email, localRecord.nonce, code);
    if (!timingSafeHexEqual(candidateHash, localRecord.otpHash)) {
      localRecord.attempts += 1;
      return res.status(401).json({ ok: false, error: 'Incorrect 6-digit OTP code.' });
    }
    verified = true;
    challengeNonce = localRecord.nonce;
  } else {
    return res.status(400).json({ ok: false, error: 'OTP session missing or expired. Tap Send 6-Digit OTP again.' });
  }

  if (!verified) {
    return res.status(401).json({ ok: false, error: 'OTP verification failed.' });
  }

  if (challengeNonce) {
    usedNonces.add(challengeNonce);
    if (usedNonces.size > 2000) usedNonces.clear();
  }
  ephemeralOtpStore.delete(email);

  const verificationToken = signPayload({
    kind: 'verified-email',
    email,
    expiresAt: Date.now() + VERIFIED_TOKEN_TTL_MS
  });

  const fbAuth = await createOptionalFirebaseCustomToken(email, displayName);

  return res.json({
    ok: true,
    email,
    verificationToken,
    uid: fbAuth.uid,
    firebaseCustomToken: fbAuth.customToken,
    message: `Gmail ${email} verified!`
  });
});

app.post('/api/contact', async (req, res) => {
  const name = String(req.body?.name || '').trim();
  const phone = String(req.body?.phone || '').trim();
  const email = normalizeEmail(req.body?.email);
  const type = String(req.body?.type || 'Website').trim();
  const message = String(req.body?.message || '').trim();
  const verificationToken = typeof req.body?.verificationToken === 'string' ? req.body.verificationToken.trim() : '';
  const firebaseIdToken = typeof req.body?.firebaseIdToken === 'string' ? req.body.firebaseIdToken.trim() : '';

  if (!name || !email || !message) {
    return res.status(400).json({ ok: false, error: 'Name, Gmail, and project details are required.' });
  }

  let verifiedVia = '';
  if (firebaseIdToken) {
    try {
      const decoded = await admin.auth().verifyIdToken(firebaseIdToken);
      if (decoded?.email && decoded.email.toLowerCase() === email) {
        verifiedVia = 'firebase-auth';
      }
    } catch {
      verifiedVia = '';
    }
  }

  if (!verifiedVia && verificationToken) {
    const parsed = verifySignedToken(verificationToken);
    if (parsed && parsed.kind === 'verified-email' && parsed.email === email && Number(parsed.expiresAt) > Date.now()) {
      verifiedVia = 'firebase-cloud-otp';
    }
  }

  if (!verifiedVia) {
    return res.status(401).json({ ok: false, error: 'Please verify your Gmail via Google or 6-digit OTP first.' });
  }

  try {
    await notifyOwner({ name, phone, email, type, message, verifiedVia });
    return res.json({ ok: true, message: 'Verified inquiry sent to Krushna via Firebase Cloud Server!' });
  } catch (err) {
    console.error('Contact notify failed:', err);
    return res.status(503).json({ ok: false, error: err?.message || 'Failed to send inquiry email.' });
  }
});

exports.otpApi = onRequest(
  {
    region: 'asia-south1',
    cors: true,
    timeoutSeconds: 30,
    memory: '256MiB'
  },
  app
);
