/**
 * Google Apps Script — Free Gmail OTP & Contact Verification Server
 * For Krushna Gujar Patil Portfolio (https://krishnagujar592-cell.github.io/krushna-gujar-patil/)
 *
 * Deploy steps:
 * 1. Open https://script.google.com -> New project
 * 2. Paste this entire file into Code.gs and Save
 * 3. Click Deploy -> New deployment -> Type: Web app
 *    - Execute as: Me (krushnagujar555@gmail.com)
 *    - Who has access: Anyone
 * 4. Authorize Gmail permission when prompted and copy the Web App URL (/exec)
 * 5. Paste that URL into googleAppsScriptUrl inside firebase-config.js
 */

const OTP_TTL_SECONDS = 300; // 5 minutes
const RESEND_COOLDOWN_MS = 30 * 1000;
const MAX_ATTEMPTS = 5;
const TOKEN_TTL_MS = 15 * 60 * 1000;

function jsonOutput(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function getSecret() {
  const props = PropertiesService.getScriptProperties();
  let secret = props.getProperty('OTP_SECRET');
  if (!secret) {
    secret = Utilities.getUuid() + '-' + Utilities.getUuid();
    props.setProperty('OTP_SECRET', secret);
  }
  return secret;
}

function normalizeEmail(raw) {
  if (typeof raw !== 'string') return null;
  const email = raw.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 254) {
    return null;
  }
  return email;
}

function hmacHex(input, secret) {
  const bytes = Utilities.computeHmacSha256Signature(input, secret);
  return bytes
    .map((b) => ('0' + (b & 0xff).toString(16)).slice(-2))
    .join('');
}

function constantTimeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function generateSixDigitOtp() {
  const digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    Utilities.getUuid() + ':' + Date.now()
  );
  const num =
    ((digest[0] & 0xff) << 24) |
    ((digest[1] & 0xff) << 16) |
    ((digest[2] & 0xff) << 8) |
    (digest[3] & 0xff);
  const code = (Math.abs(num) % 900000) + 100000;
  return String(code);
}

function createVerificationToken(email, secret) {
  const payloadObj = {
    email: email,
    expiresAt: Date.now() + TOKEN_TTL_MS
  };
  const payloadB64 = Utilities.base64EncodeWebSafe(JSON.stringify(payloadObj));
  const sig = hmacHex(payloadB64, secret);
  return payloadB64 + '.' + sig;
}

function verifyVerificationToken(token, expectedEmail, secret) {
  if (typeof token !== 'string' || token.indexOf('.') === -1) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const payloadB64 = parts[0];
  const sig = parts[1];
  const expectedSig = hmacHex(payloadB64, secret);
  if (!constantTimeEqual(sig, expectedSig)) return false;

  try {
    const jsonStr = Utilities.newBlob(
      Utilities.base64DecodeWebSafe(payloadB64)
    ).getDataAsString();
    const parsed = JSON.parse(jsonStr);
    return parsed.email === expectedEmail && Number(parsed.expiresAt) > Date.now();
  } catch (err) {
    return false;
  }
}

function doGet() {
  return jsonOutput({
    ok: true,
    service: 'Krushna Google Apps Script OTP Server',
    sender: Session.getEffectiveUser().getEmail()
  });
}

function doPost(e) {
  let body = {};
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return jsonOutput({ ok: false, error: 'Invalid JSON request.' });
  }

  const action = String(body.action || '').trim().toLowerCase();
  const secret = getSecret();

  if (action === 'send') {
    return handleSendOtp(body, secret);
  }
  if (action === 'verify') {
    return handleVerifyOtp(body, secret);
  }
  if (action === 'contact') {
    return handleContactSubmit(body, secret);
  }

  return jsonOutput({ ok: false, error: 'Unknown action. Use send, verify, or contact.' });
}

function handleSendOtp(body, secret) {
  const email = normalizeEmail(body.email);
  if (!email) {
    return jsonOutput({ ok: false, error: 'Enter a valid Gmail / email address.' });
  }

  const cache = CacheService.getScriptCache();
  const cacheKey = 'otp:' + email;
  const existingRaw = cache.get(cacheKey);
  if (existingRaw) {
    try {
      const existing = JSON.parse(existingRaw);
      if (Date.now() - existing.lastSentAt < RESEND_COOLDOWN_MS) {
        const waitSec = Math.ceil((RESEND_COOLDOWN_MS - (Date.now() - existing.lastSentAt)) / 1000);
        return jsonOutput({
          ok: false,
          error: 'Please wait ' + waitSec + 's before requesting another OTP.'
        });
      }
    } catch (err) {
      // Ignore malformed cache entry
    }
  }

  const code = generateSixDigitOtp();
  const record = {
    hash: hmacHex(email + ':' + code, secret),
    lastSentAt: Date.now(),
    expiresAt: Date.now() + OTP_TTL_SECONDS * 1000,
    attempts: 0
  };

  try {
    MailApp.sendEmail({
      to: email,
      name: 'Krushna Gujar Patil',
      subject: code + ' is your verification OTP — Krushna Gujar Patil',
      body:
        'Hello,\n\n' +
        'Your 6-digit verification OTP is: ' + code + '\n' +
        'This code expires in 5 minutes.\n\n' +
        '— Krushna Gujar Patil (App & Web Developer)',
      htmlBody:
        '<div style="font-family:system-ui,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#faf3e8;color:#1e1510;border-radius:14px;border:1px solid #e4d4be;">' +
        '<h2 style="margin:0 0 8px;font-family:Georgia,serif;color:#7a492e;">Krushna Gujar Patil</h2>' +
        '<p style="margin:0 0 16px;color:#694e3f;font-size:14px;">Gmail Verification Code</p>' +
        '<div style="background:#fffbf5;border:1px solid #dcc7ad;border-radius:10px;padding:18px;text-align:center;margin-bottom:16px;">' +
        '<span style="font-size:30px;font-weight:800;letter-spacing:6px;color:#1e1510;">' + code + '</span>' +
        '</div>' +
        '<p style="margin:0;font-size:13px;color:#694e3f;">This OTP is valid for <strong>5 minutes</strong>. Enter it on the website to verify your Gmail and send your message.</p>' +
        '</div>'
    });
  } catch (err) {
    return jsonOutput({
      ok: false,
      error: 'Google MailApp error: ' + err.message
    });
  }

  cache.put(cacheKey, JSON.stringify(record), OTP_TTL_SECONDS);
  return jsonOutput({
    ok: true,
    email: email,
    provider: 'google-apps-script',
    message: '6-digit OTP sent to ' + email + '. Check Inbox or Spam.'
  });
}

function handleVerifyOtp(body, secret) {
  const email = normalizeEmail(body.email);
  const code = typeof body.code === 'string' ? body.code.trim() : '';
  if (!email || !/^\d{6}$/.test(code)) {
    return jsonOutput({ ok: false, error: 'Valid email and 6-digit OTP are required.' });
  }

  const cache = CacheService.getScriptCache();
  const cacheKey = 'otp:' + email;
  const raw = cache.get(cacheKey);
  if (!raw) {
    return jsonOutput({ ok: false, error: 'OTP expired or not requested. Please send a new OTP.' });
  }

  let record;
  try {
    record = JSON.parse(raw);
  } catch (err) {
    return jsonOutput({ ok: false, error: 'OTP cache error. Please request a new OTP.' });
  }

  if (Date.now() > Number(record.expiresAt)) {
    cache.remove(cacheKey);
    return jsonOutput({ ok: false, error: 'OTP expired. Please request a new OTP.' });
  }

  if (Number(record.attempts) >= MAX_ATTEMPTS) {
    cache.remove(cacheKey);
    return jsonOutput({ ok: false, error: 'Too many wrong attempts. Request a new OTP.' });
  }

  const candidateHash = hmacHex(email + ':' + code, secret);
  if (!constantTimeEqual(candidateHash, record.hash)) {
    record.attempts = Number(record.attempts) + 1;
    cache.put(cacheKey, JSON.stringify(record), OTP_TTL_SECONDS);
    return jsonOutput({ ok: false, error: 'Incorrect OTP code.' });
  }

  cache.remove(cacheKey);
  const verificationToken = createVerificationToken(email, secret);
  return jsonOutput({
    ok: true,
    email: email,
    verificationToken: verificationToken
  });
}

function handleContactSubmit(body, secret) {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = normalizeEmail(body.email);
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const type = typeof body.type === 'string' ? body.type.trim() : 'Project Inquiry';
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  const verificationToken = body.verificationToken;

  if (!name || !email || !message) {
    return jsonOutput({ ok: false, error: 'Name, verified email, and message are required.' });
  }

  if (!verifyVerificationToken(verificationToken, email, secret)) {
    return jsonOutput({ ok: false, error: 'OTP verification expired. Please verify your Gmail again.' });
  }

  const ownerEmail = Session.getEffectiveUser().getEmail() || 'krushnagujar555@gmail.com';
  const id = Utilities.getUuid().slice(0, 8);

  MailApp.sendEmail({
    to: ownerEmail,
    replyTo: email,
    subject: '[Portfolio - Gmail Verified #' + id + '] ' + type + ' — ' + name,
    body:
      'New verified inquiry from your website:\n\n' +
      'ID: ' + id + '\n' +
      'Name: ' + name + '\n' +
      'Verified Gmail: ' + email + '\n' +
      'Phone: ' + (phone || 'Not provided') + '\n' +
      'Project Type: ' + type + '\n\n' +
      'Message:\n' + message
  });

  return jsonOutput({
    ok: true,
    id: id,
    verifiedVia: 'google-apps-script',
    ownerNotified: true
  });
}
