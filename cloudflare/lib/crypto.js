const encoder = new TextEncoder();
const decoder = new TextDecoder();

/** Generate cryptographically random lowercase hex string. */
export function randomHex(byteCount = 16) {
  const bytes = new Uint8Array(byteCount);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Generate uniform 6-digit numeric OTP using rejection sampling. */
export function generateSixDigitOtp() {
  const limit = Math.floor(0x100000000 / 900000) * 900000;
  const arr = new Uint32Array(1);
  let val = 0;
  do {
    crypto.getRandomValues(arr);
    val = arr[0];
  } while (val >= limit);
  return String((val % 900000) + 100000);
}

export function toBase64Url(input) {
  const bytes = input instanceof Uint8Array ? input : encoder.encode(String(input));
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function fromBase64Url(str) {
  const padded = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const bin = atob(padded + '='.repeat(padLen));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export async function sha256Hex(text) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(String(text)));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Constant-time string comparison for fixed-length digests and signatures. */
export function constantTimeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function hmacSignRaw(secret, data) {
  if (!secret || typeof secret !== 'string') {
    throw new Error('Server signing secret (OTP_SECRET) is not configured.');
  }
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(data));
  return toBase64Url(new Uint8Array(sig));
}

/** Sign JSON payload with HMAC-SHA256 (<payload>.<sig>). */
export async function signHmacToken(payload, secret) {
  const body = toBase64Url(JSON.stringify(payload));
  const sig = await hmacSignRaw(secret, body);
  return `${body}.${sig}`;
}

/** Verify HMAC-SHA256 token and check expiry timestamp if present. */
export async function verifyHmacToken(token, secret) {
  if (typeof token !== 'string' || !token.includes('.') || !secret) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;

  const expectedSig = await hmacSignRaw(secret, body);
  if (!constantTimeEqual(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(decoder.decode(fromBase64Url(body)));
    if (parsed?.expiresAt && Date.now() > Number(parsed.expiresAt)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/** Derive PBKDF2-SHA256 hex digest matching client SubtleCrypto behavior. */
export async function hashPasswordPbkdf2(password, salt, iterations = 100000) {
  const material = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: encoder.encode(salt), iterations, hash: 'SHA-256' },
    material,
    256
  );
  return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, '0')).join('');
}
