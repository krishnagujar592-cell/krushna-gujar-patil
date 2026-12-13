import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import nodemailer from 'nodemailer';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.8-flash'];
const KRUSHNA_ASSISTANT_SYSTEM = [
  'You are the friendly AI Customer Help Assistant for Krushna Narayan Gujar Patil (App Developer & Web Developer).',
  'Answer clearly and concisely in the same language the customer uses (English, Marathi, or Romanized Marathi).',
  'Services: Mobile App Development (Android, Kotlin/Java, Flutter, React Native), Web Development (HTML5, CSS3, JavaScript, React, Next.js, Node.js), UI/UX & Deployment.',
  'Typical timelines & estimator ranges: Business/Portfolio Website ~7 days (around ₹8,000–₹13,500), Full-Stack Web App ~14 days (₹16,000+), Mobile App ~18 days (₹20,000+), Mobile App + Website ~28 days (₹32,000+). Customers can use the Cost Estimator section on the page.',
  'Customer Portal features: Customers can bookmark showcase projects, save custom project ideas under My Saved Projects, export JSON, and send verified messages.',
  'Official contact details: Phones +919373531067 and +919673911067, WhatsApp +919673911067, Gmail krushnagujar55@gmail.com, GitHub krishnagujar592-cell.'
].join(' ');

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

/** In-memory store: email -> { hash, nonce, expiresAt, lastSentAt, attempts } */
const otpStore = new Map();
const usedOtpNonces = new Set();

function signOtpChallenge(payloadObj) {
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto.createHmac('sha256', OTP_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyOtpChallengeToken(token) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', OTP_SECRET).update(payload).digest('base64url');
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
  return crypto.createHmac('sha256', OTP_SECRET).update(`${email}:${nonce}:${code}`).digest('hex');
}

function normalizeEmail(rawEmail) {
  if (typeof rawEmail !== 'string') return null;
  const cleaned = rawEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned) || cleaned.length > 254) {
    return null;
  }
  return cleaned;
}

function hashOtp(email, code) {
  return crypto.createHmac('sha256', OTP_SECRET).update(`${email}:${code}`).digest('hex');
}

function createVerificationToken(email) {
  const expiresAt = Date.now() + VERIFIED_TOKEN_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ email, expiresAt })).toString('base64url');
  const sig = crypto.createHmac('sha256', OTP_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyVerificationToken(token, expectedEmail) {
  if (typeof token !== 'string' || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  const expectedSig = crypto.createHmac('sha256', OTP_SECRET).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return parsed.email === expectedEmail && Number(parsed.expiresAt) > Date.now();
  } catch {
    return false;
  }
}

function hasGmailCredentials() {
  return Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
}

function hasBrevoCredentials() {
  return Boolean((process.env.BREVO_API_KEY || '').trim());
}

function getEmailProviderName() {
  if (hasBrevoCredentials()) return 'brevo-https';
  if (hasGmailCredentials()) return 'gmail-smtp';
  if (OTP_DEV_MODE) return 'dev-console';
  return 'unconfigured';
}

function createGmailTransport() {
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_APP_PASSWORD
    }
  });
}

async function sendViaBrevo({ to, subject, text, html, replyTo, fromName = 'Krushna Gujar Patil' }) {
  const apiKey = (process.env.BREVO_API_KEY || '').trim();
  const senderEmail = (process.env.BREVO_SENDER_EMAIL || process.env.GMAIL_USER || 'krushnagujar555@gmail.com').trim();
  const payload = {
    sender: { name: fromName, email: senderEmail },
    to: [{ email: to }],
    subject,
    textContent: text,
    htmlContent: html
  };
  if (replyTo) {
    payload.replyTo = { email: replyTo };
  }

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      'Content-Type': 'application/json',
      accept: 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    const errText = (await res.text().catch(() => '')).trim();
    throw new Error(`Brevo API error (${res.status}): ${errText || 'Failed to send email'}`);
  }
}

async function sendGmailOtp(recipientEmail, code) {
  const subject = `${code} is your verification OTP — Krushna Gujar Patil`;
  const text = `Hello,\n\nYour 6-digit verification OTP is: ${code}\nThis code expires in 5 minutes.\n\nIf you did not request this, you can safely ignore this email.\n\n— Krushna Gujar Patil (App & Web Developer)`;
  const html = `
        <div style="font-family:system-ui,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#faf3e8;color:#1e1510;border-radius:14px;border:1px solid #e4d4be;">
          <h2 style="margin:0 0 8px;font-family:Georgia,serif;color:#7a492e;">Krushna Gujar Patil</h2>
          <p style="margin:0 0 16px;color:#694e3f;font-size:14px;">Email Verification Code</p>
          <div style="background:#fffbf5;border:1px solid #dcc7ad;border-radius:10px;padding:18px;text-align:center;margin-bottom:16px;">
            <span style="font-size:30px;font-weight:800;letter-spacing:6px;color:#1e1510;">${code}</span>
          </div>
          <p style="margin:0;font-size:13px;color:#694e3f;">This OTP is valid for <strong>5 minutes</strong>. Enter it on the website to verify your Gmail and send your message.</p>
        </div>
      `;

  if (hasBrevoCredentials()) {
    await sendViaBrevo({ to: recipientEmail, subject, text, html });
    return 'brevo-https';
  }

  if (hasGmailCredentials()) {
    const transporter = createGmailTransport();
    await transporter.sendMail({
      from: `"Krushna Gujar Patil" <${process.env.GMAIL_USER}>`,
      to: recipientEmail,
      subject,
      text,
      html
    });
    return 'gmail-smtp';
  }

  if (OTP_DEV_MODE) {
    console.log(`[OTP DEV MODE] Gmail OTP for ${recipientEmail}: ${code} (expires in 5 min)`);
    return 'dev-console';
  }

  throw new Error('Email OTP server is not configured. Set BREVO_API_KEY (HTTPS) or GMAIL_USER + GMAIL_APP_PASSWORD.');
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

async function notifyOwnerByEmail(entry) {
  const senderEmail = (process.env.GMAIL_USER || 'krushnagujar555@gmail.com').trim();
  const ownerEmail = (process.env.OWNER_EMAIL || senderEmail).trim();
  const subject = `[Portfolio Inquiry] ${entry.type} — ${entry.name}`;
  const text = `New verified inquiry on your website:\n\nName: ${entry.name}\nVerified Email: ${entry.email}\nPhone: ${entry.phone || 'Not provided'}\nProject Type: ${entry.type}\nVerified Via: ${entry.verifiedVia}\n\nMessage:\n${entry.message}`;

  if (hasBrevoCredentials()) {
    await sendViaBrevo({
      to: ownerEmail,
      replyTo: entry.email,
      fromName: 'Portfolio Contact',
      subject,
      text,
      html: `<pre style="font-family:system-ui,sans-serif;white-space:pre-wrap;">${escapeHtml(text)}</pre>`
    });
    return true;
  }

  if (!hasGmailCredentials()) return false;
  const transporter = createGmailTransport();
  await transporter.sendMail({
    from: `"Portfolio Contact" <${senderEmail}>`,
    to: ownerEmail,
    replyTo: entry.email,
    subject,
    text
  });
  return true;
}

async function verifyFirebaseEmailToken(idToken, expectedEmail) {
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
  return Boolean(
    user &&
    typeof user.email === 'string' &&
    user.email.toLowerCase() === expectedEmail &&
    user.emailVerified
  );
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
    emailProvider: getEmailProviderName(),
    firebaseVerifyEnabled: Boolean(process.env.FIREBASE_WEB_API_KEY),
    geminiEnabled: Boolean(process.env.GEMINI_API_KEY)
  });
});

app.post('/api/otp/send', async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  if (!email) {
    return res.status(400).json({ ok: false, error: 'Enter a valid Gmail / email address.' });
  }

  const existing = otpStore.get(email);
  if (existing && Date.now() - existing.lastSentAt < RESEND_COOLDOWN_MS) {
    const waitSec = Math.ceil((RESEND_COOLDOWN_MS - (Date.now() - existing.lastSentAt)) / 1000);
    return res.status(429).json({ ok: false, error: `Please wait ${waitSec}s before requesting another OTP.` });
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const nonce = crypto.randomBytes(12).toString('hex');
  const expiresAt = Date.now() + OTP_EXPIRY_MS;
  const challengeHash = hashChallengeOtp(email, nonce, code);
  const challengeToken = signOtpChallenge({
    kind: 'otp-challenge',
    email,
    nonce,
    expiresAt,
    otpHash: challengeHash
  });

  try {
    const provider = await sendGmailOtp(email, code);
    otpStore.set(email, {
      hash: challengeHash,
      nonce,
      expiresAt,
      lastSentAt: Date.now(),
      attempts: 0
    });
    const body = {
      ok: true,
      provider,
      email,
      challengeToken,
      message: provider === 'dev-console'
        ? `Local test mode (Gmail App Password not set yet). Test OTP: ${code}`
        : `6-digit OTP sent to ${email}. Check Inbox or Spam.`
    };
    if (provider === 'dev-console') {
      body.devOtp = code;
    }
    return res.json(body);
  } catch (err) {
    return res.status(503).json({ ok: false, error: err.message });
  }
});

app.post('/api/otp/verify', (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  const challengeToken = typeof req.body?.challengeToken === 'string' ? req.body.challengeToken.trim() : '';

  if (!email || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ ok: false, error: 'Valid email address and 6-digit OTP are required.' });
  }

  const record = otpStore.get(email);
  let verifiedNonce = null;

  if (challengeToken) {
    const parsed = verifyOtpChallengeToken(challengeToken);
    if (!parsed || parsed.kind !== 'otp-challenge' || parsed.email !== email) {
      return res.status(400).json({ ok: false, error: 'Invalid OTP challenge token. Please request a new OTP.' });
    }
    if (usedOtpNonces.has(parsed.nonce)) {
      return res.status(400).json({ ok: false, error: 'This OTP was already used. Please request a new OTP.' });
    }
    if (Date.now() > Number(parsed.expiresAt)) {
      return res.status(400).json({ ok: false, error: 'OTP expired. Please request a new OTP.' });
    }
    if (record && record.nonce === parsed.nonce && record.attempts >= MAX_VERIFY_ATTEMPTS) {
      otpStore.delete(email);
      return res.status(429).json({ ok: false, error: 'Too many wrong attempts. Request a new OTP.' });
    }
    const candidateHash = hashChallengeOtp(email, parsed.nonce, code);
    const matches = crypto.timingSafeEqual(Buffer.from(candidateHash), Buffer.from(parsed.otpHash));
    if (!matches) {
      if (record && record.nonce === parsed.nonce) {
        record.attempts += 1;
      }
      return res.status(401).json({ ok: false, error: 'Incorrect OTP code.' });
    }
    verifiedNonce = parsed.nonce;
  } else {
    if (!record) {
      return res.status(400).json({ ok: false, error: 'No active OTP found. Please request a new OTP.' });
    }
    if (Date.now() > record.expiresAt) {
      otpStore.delete(email);
      return res.status(400).json({ ok: false, error: 'OTP expired. Please request a new OTP.' });
    }
    if (record.attempts >= MAX_VERIFY_ATTEMPTS) {
      otpStore.delete(email);
      return res.status(429).json({ ok: false, error: 'Too many wrong attempts. Request a new OTP.' });
    }

    const candidateHash = hashChallengeOtp(email, record.nonce, code);
    const matches = crypto.timingSafeEqual(Buffer.from(candidateHash), Buffer.from(record.hash));
    if (!matches) {
      record.attempts += 1;
      return res.status(401).json({ ok: false, error: 'Incorrect OTP code.' });
    }
    verifiedNonce = record.nonce;
  }

  if (verifiedNonce) {
    usedOtpNonces.add(verifiedNonce);
    if (usedOtpNonces.size > 2000) usedOtpNonces.clear();
  }
  otpStore.delete(email);
  const verificationToken = createVerificationToken(email);
  return res.json({ ok: true, email, verificationToken });
});

function normalizePhone(rawPhone) {
  if (typeof rawPhone !== 'string') return null;
  const cleaned = rawPhone.replace(/[\s()-]/g, '');
  if (/^\+[1-9]\d{7,14}$/.test(cleaned)) return cleaned;
  if (/^[6-9]\d{9}$/.test(cleaned)) return `+91${cleaned}`;
  return null;
}

async function sendWhatsAppMessage(phone, code) {
  if (process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID) {
    const recipient = phone.replace(/^\+/, '');
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: recipient,
          type: 'text',
          text: { body: `Your Krushna Narayan Gujar Patil verification OTP is ${code}. Valid for 5 minutes.` }
        })
      }
    );
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`WhatsApp Cloud API error: ${errText || res.status}`);
    }
    return 'whatsapp-cloud-api';
  }

  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_WHATSAPP_FROM) {
    const auth = Buffer.from(
      `${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`
    ).toString('base64');
    const body = new URLSearchParams({
      To: `whatsapp:${phone}`,
      From: `whatsapp:${process.env.TWILIO_WHATSAPP_FROM}`,
      Body: `Your Krushna Narayan Gujar Patil verification OTP is ${code}. Valid for 5 minutes.`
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
      throw new Error(`Twilio WhatsApp error: ${errText || res.status}`);
    }
    return 'twilio-whatsapp';
  }

  throw new Error('WhatsApp Cloud API is not configured on server.');
}

app.post('/api/whatsapp/send', async (req, res) => {
  const phone = normalizePhone(req.body?.phone);
  if (!phone) {
    return res.status(400).json({ ok: false, error: 'Enter a valid WhatsApp number (e.g. +919673911067).' });
  }

  const key = `wa:${phone}`;
  const existing = otpStore.get(key);
  if (existing && Date.now() - existing.lastSentAt < RESEND_COOLDOWN_MS) {
    const waitSec = Math.ceil((RESEND_COOLDOWN_MS - (Date.now() - existing.lastSentAt)) / 1000);
    return res.status(429).json({ ok: false, error: `Please wait ${waitSec}s before requesting another WhatsApp OTP.` });
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const hash = hashOtp(key, code);

  try {
    const provider = await sendWhatsAppMessage(phone, code);
    otpStore.set(key, {
      hash,
      expiresAt: Date.now() + OTP_EXPIRY_MS,
      lastSentAt: Date.now(),
      attempts: 0
    });
    return res.json({ ok: true, provider, phone, message: `WhatsApp OTP sent to ${phone}.` });
  } catch (err) {
    return res.status(503).json({ ok: false, error: err.message });
  }
});

app.post('/api/whatsapp/verify', (req, res) => {
  const phone = normalizePhone(req.body?.phone);
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  if (!phone || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ ok: false, error: 'Valid WhatsApp number and 6-digit OTP are required.' });
  }

  const key = `wa:${phone}`;
  const record = otpStore.get(key);
  if (!record) {
    return res.status(400).json({ ok: false, error: 'No active WhatsApp OTP found.' });
  }
  if (Date.now() > record.expiresAt) {
    otpStore.delete(key);
    return res.status(400).json({ ok: false, error: 'WhatsApp OTP expired. Request a new code.' });
  }
  if (record.attempts >= MAX_VERIFY_ATTEMPTS) {
    otpStore.delete(key);
    return res.status(429).json({ ok: false, error: 'Too many wrong attempts.' });
  }

  const candidateHash = hashOtp(key, code);
  const matches = crypto.timingSafeEqual(Buffer.from(candidateHash), Buffer.from(record.hash));
  if (!matches) {
    record.attempts += 1;
    return res.status(401).json({ ok: false, error: 'Incorrect WhatsApp OTP code.' });
  }

  otpStore.delete(key);
  return res.json({ ok: true, phone });
});

app.post('/api/contact', async (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email = normalizeEmail(req.body?.email);
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
  const type = typeof req.body?.type === 'string' ? req.body.type.trim() : 'Project Inquiry';
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  const verificationToken = req.body?.verificationToken;
  const firebaseIdToken = req.body?.firebaseIdToken;

  if (!name || !email || !message) {
    return res.status(400).json({ ok: false, error: 'Name, verified email, and message are required.' });
  }

  let verifiedVia = null;
  if (verifyVerificationToken(verificationToken, email)) {
    verifiedVia = 'gmail-otp';
  } else if (await verifyFirebaseEmailToken(firebaseIdToken, email)) {
    verifiedVia = 'google-gmail-login';
  }

  if (!verifiedVia) {
    return res.status(403).json({
      ok: false,
      error: 'Email verification failed or expired. Please verify via Gmail Login or Email OTP.'
    });
  }

  const entry = {
    id: crypto.randomUUID(),
    name,
    email,
    phone,
    type,
    message,
    verifiedVia,
    createdAt: new Date().toISOString()
  };

  await saveSubmission(entry);
  let ownerNotified = false;
  try {
    ownerNotified = await notifyOwnerByEmail(entry);
  } catch (err) {
    console.warn('[Owner Email Warning]', err.message);
  }

  console.log(`[VERIFIED INQUIRY] ${name} (${email}) via ${verifiedVia}: ${type}`);
  return res.status(201).json({ ok: true, id: entry.id, verifiedVia, ownerNotified });
});

app.post('/api/assistant', async (req, res) => {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return res.status(503).json({
      ok: false,
      code: 'GEMINI_UNCONFIGURED',
      error: 'GEMINI_API_KEY is not configured on the server.'
    });
  }

  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  const previousInteractionId =
    typeof req.body?.previousInteractionId === 'string' ? req.body.previousInteractionId.trim() : '';
  const customerName = typeof req.body?.customerName === 'string' ? req.body.customerName.trim() : '';

  if (!message || message.length > 2000) {
    return res.status(400).json({ ok: false, error: 'Please enter a message (max 2000 characters).' });
  }

  try {
    const client = new GoogleGenAI({ apiKey });
    const systemInstruction = customerName
      ? `${KRUSHNA_ASSISTANT_SYSTEM} You are currently helping customer: ${customerName}.`
      : KRUSHNA_ASSISTANT_SYSTEM;

    let lastErr = null;
    for (const model of GEMINI_MODELS) {
      try {
        const params = {
          model,
          input: message,
          system_instruction: systemInstruction
        };
        if (previousInteractionId) {
          params.previous_interaction_id = previousInteractionId;
        }
        const interaction = await client.interactions.create(params);
        return res.json({
          ok: true,
          model,
          reply: interaction.output_text || 'Sorry, I could not generate a response right now.',
          interactionId: interaction.id || null
        });
      } catch (err) {
        lastErr = err;
        const status = Number(err?.status);
        if (status !== 503 && status !== 429) {
          throw err;
        }
      }
    }
    throw lastErr || new Error('Gemini models temporarily unavailable.');
  } catch (err) {
    return res.status(502).json({
      ok: false,
      error: err.message || 'Gemini API request failed.'
    });
  }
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
  console.log(`Krushna Gmail OTP Server listening on http://localhost:${PORT} (provider: ${getEmailProviderName()})`);
});
