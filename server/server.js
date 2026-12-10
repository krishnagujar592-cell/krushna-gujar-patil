import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SITE_ROOT = path.resolve(__dirname, '..');
const SUBMISSIONS_FILE = path.join(__dirname, 'submissions.json');

const PORT = Number(process.env.PORT) || 3000;
const OTP_SECRET = process.env.OTP_SECRET || crypto.randomBytes(32).toString('hex');
const OTP_EXPIRY_MS = 5 * 60 * 1000;
const RESEND_COOLDOWN_MS = 30 * 1000;
const MAX_VERIFY_ATTEMPTS = 5;
const VERIFIED_TOKEN_TTL_MS = 15 * 60 * 1000;
const OTP_DEV_MODE = process.env.OTP_DEV_MODE === 'true';

const app = express();
app.use(express.json({ limit: '64kb' }));

const allowedOrigins = (process.env.CORS_ORIGIN || '*')
  .split(',')
  .map((item) => item.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by CORS'));
    }
  })
);

/** In-memory store: phone -> { hash, expiresAt, lastSentAt, attempts } */
const otpStore = new Map();

function normalizePhone(rawPhone) {
  if (typeof rawPhone !== 'string') return null;
  const cleaned = rawPhone.replace(/[\s()-]/g, '');
  if (/^\+[1-9]\d{7,14}$/.test(cleaned)) return cleaned;
  if (/^[6-9]\d{9}$/.test(cleaned)) return `+91${cleaned}`;
  return null;
}

function hashOtp(phone, code) {
  return crypto.createHmac('sha256', OTP_SECRET).update(`${phone}:${code}`).digest('hex');
}

function createVerificationToken(phone) {
  const expiresAt = Date.now() + VERIFIED_TOKEN_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ phone, expiresAt })).toString('base64url');
  const sig = crypto.createHmac('sha256', OTP_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyVerificationToken(token, expectedPhone) {
  if (typeof token !== 'string' || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  const expectedSig = crypto.createHmac('sha256', OTP_SECRET).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return parsed.phone === expectedPhone && Number(parsed.expiresAt) > Date.now();
  } catch {
    return false;
  }
}

function getSmsProviderName() {
  if (process.env.FAST2SMS_API_KEY) return 'fast2sms';
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_PHONE_NUMBER) {
    return 'twilio';
  }
  if (OTP_DEV_MODE) return 'dev-console';
  return 'unconfigured';
}

async function dispatchSmsOtp(phone, code) {
  if (process.env.FAST2SMS_API_KEY) {
    const localTen = phone.replace(/^\+91/, '');
    const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'POST',
      headers: {
        authorization: process.env.FAST2SMS_API_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        route: 'otp',
        variables_values: code,
        numbers: localTen
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.return === false) {
      throw new Error(data.message || 'Fast2SMS failed to send OTP');
    }
    return 'fast2sms';
  }

  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_PHONE_NUMBER) {
    const auth = Buffer.from(
      `${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`
    ).toString('base64');
    const body = new URLSearchParams({
      To: phone,
      From: process.env.TWILIO_PHONE_NUMBER,
      Body: `Your Krushna Gujar Patil verification OTP is ${code}. Valid for 5 minutes.`
    });
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body
      }
    );
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Twilio error: ${errText || res.status}`);
    }
    return 'twilio';
  }

  if (OTP_DEV_MODE) {
    console.log(`[OTP DEV MODE] OTP for ${phone}: ${code} (expires in 5 min)`);
    return 'dev-console';
  }

  throw new Error('No SMS provider configured. Set FAST2SMS_API_KEY, Twilio credentials, or OTP_DEV_MODE=true.');
}

async function verifyFirebaseIdToken(idToken, expectedPhone) {
  const apiKey = process.env.FIREBASE_WEB_API_KEY;
  if (!apiKey || typeof idToken !== 'string' || !idToken) return false;

  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken })
    }
  );
  if (!res.ok) return false;
  const data = await res.json().catch(() => null);
  const user = data?.users?.[0];
  return Boolean(user && user.phoneNumber === expectedPhone);
}

async function saveSubmission(entry) {
  let existing = [];
  try {
    const raw = await fs.readFile(SUBMISSIONS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) existing = parsed;
  } catch {
    existing = [];
  }
  existing.push(entry);
  await fs.writeFile(SUBMISSIONS_FILE, JSON.stringify(existing, null, 2), 'utf8');
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    smsProvider: getSmsProviderName(),
    firebaseVerifyEnabled: Boolean(process.env.FIREBASE_WEB_API_KEY)
  });
});

app.post('/api/otp/send', async (req, res) => {
  const phone = normalizePhone(req.body?.phone);
  if (!phone) {
    return res.status(400).json({ ok: false, error: 'Enter a valid phone number (e.g. +919673911067).' });
  }

  const existing = otpStore.get(phone);
  if (existing && Date.now() - existing.lastSentAt < RESEND_COOLDOWN_MS) {
    const waitSec = Math.ceil((RESEND_COOLDOWN_MS - (Date.now() - existing.lastSentAt)) / 1000);
    return res.status(429).json({ ok: false, error: `Please wait ${waitSec}s before requesting another OTP.` });
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const hash = hashOtp(phone, code);

  try {
    const provider = await dispatchSmsOtp(phone, code);
    otpStore.set(phone, {
      hash,
      expiresAt: Date.now() + OTP_EXPIRY_MS,
      lastSentAt: Date.now(),
      attempts: 0
    });
    return res.json({
      ok: true,
      provider,
      message: provider === 'dev-console'
        ? 'OTP generated in server console (local dev mode).'
        : 'OTP sent via SMS.'
    });
  } catch (err) {
    return res.status(503).json({ ok: false, error: err.message });
  }
});

app.post('/api/otp/verify', (req, res) => {
  const phone = normalizePhone(req.body?.phone);
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';

  if (!phone || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ ok: false, error: 'Valid phone number and 6-digit OTP are required.' });
  }

  const record = otpStore.get(phone);
  if (!record) {
    return res.status(400).json({ ok: false, error: 'No active OTP found. Please request a new OTP.' });
  }
  if (Date.now() > record.expiresAt) {
    otpStore.delete(phone);
    return res.status(400).json({ ok: false, error: 'OTP expired. Please request a new OTP.' });
  }
  if (record.attempts >= MAX_VERIFY_ATTEMPTS) {
    otpStore.delete(phone);
    return res.status(429).json({ ok: false, error: 'Too many wrong attempts. Request a new OTP.' });
  }

  const candidateHash = hashOtp(phone, code);
  const matches = crypto.timingSafeEqual(Buffer.from(candidateHash), Buffer.from(record.hash));
  if (!matches) {
    record.attempts += 1;
    return res.status(401).json({ ok: false, error: 'Incorrect OTP code.' });
  }

  otpStore.delete(phone);
  const verificationToken = createVerificationToken(phone);
  return res.json({ ok: true, phone, verificationToken });
});

app.post('/api/contact', async (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const phone = normalizePhone(req.body?.phone);
  const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  const type = typeof req.body?.type === 'string' ? req.body.type.trim() : 'Project Inquiry';
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  const verificationToken = req.body?.verificationToken;
  const firebaseIdToken = req.body?.firebaseIdToken;

  if (!name || !phone || !message) {
    return res.status(400).json({ ok: false, error: 'Name, verified phone, and message are required.' });
  }

  let verifiedVia = null;
  if (verifyVerificationToken(verificationToken, phone)) {
    verifiedVia = 'otp-server';
  } else if (await verifyFirebaseIdToken(firebaseIdToken, phone)) {
    verifiedVia = 'firebase-phone-auth';
  }

  if (!verifiedVia) {
    return res.status(403).json({
      ok: false,
      error: 'Phone OTP verification failed or expired. Please verify your phone again.'
    });
  }

  const entry = {
    id: crypto.randomUUID(),
    name,
    phone,
    email,
    type,
    message,
    verifiedVia,
    createdAt: new Date().toISOString()
  };

  await saveSubmission(entry);
  console.log(`[VERIFIED INQUIRY] ${name} (${phone}) via ${verifiedVia}: ${type}`);
  return res.status(201).json({ ok: true, id: entry.id, verifiedVia });
});

// Block direct static serving of server files and dotfiles
app.use((req, res, next) => {
  if (req.path.startsWith('/server') || path.basename(req.path).startsWith('.')) {
    return res.status(404).end();
  }
  return next();
});

app.use(express.static(SITE_ROOT));

app.listen(PORT, () => {
  console.log(`Krushna OTP Server listening on http://localhost:${PORT} (provider: ${getSmsProviderName()})`);
});
