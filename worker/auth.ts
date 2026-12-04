const COOKIE_NAME = 'pendu_session';
const DEFAULT_SECRET = 'pendublogs-cf-session-secret-change-via-wrangler-secret';

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return `pbkdf2:${toHex(salt)}:${toHex(new Uint8Array(bits))}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = String(storedHash || '').split(':');
  if (parts[0] !== 'pbkdf2' || parts.length !== 3) return false;
  const [, saltHex, hashHex] = parts;
  const salt = new Uint8Array(saltHex.match(/.{2}/g)?.map((h) => parseInt(h, 16)) || []);
  const expected = new Uint8Array(hashHex.match(/.{2}/g)?.map((h) => parseInt(h, 16)) || []);
  if (!salt.length || !expected.length) return false;

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return timingSafeEqual(new Uint8Array(bits), expected);
}

async function signHmac(data: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret || DEFAULT_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  return toBase64Url(new Uint8Array(sig));
}

export async function createSessionCookie(
  user: { id: number; username: string },
  secret?: string,
  isHttps = true
): Promise<string> {
  const payload = {
    id: user.id,
    username: user.username,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 14,
  };
  const data = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const sig = await signHmac(data, secret || DEFAULT_SECRET);
  const maxAge = 60 * 60 * 24 * 14;
  return `${COOKIE_NAME}=${data}.${sig}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${isHttps ? '; Secure' : ''}`;
}

export function clearSessionCookie(isHttps = true): string {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${isHttps ? '; Secure' : ''}`;
}

export async function getSessionUserId(req: Request, secret?: string): Promise<number | null> {
  const cookieHeader = req.headers.get('Cookie') || '';
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${COOKIE_NAME}=([^;]+)`));
  if (!match) return null;
  const parts = match[1].split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expectedSig = await signHmac(data, secret || DEFAULT_SECRET);
  const a = new TextEncoder().encode(sig);
  const b = new TextEncoder().encode(expectedSig);
  if (!timingSafeEqual(a, b)) return null;
  try {
    const json = new TextDecoder().decode(fromBase64Url(data));
    const parsed = JSON.parse(json) as { id?: number; exp?: number };
    if (parsed.exp && Date.now() > parsed.exp) return null;
    return typeof parsed.id === 'number' ? parsed.id : null;
  } catch {
    return null;
  }
}
