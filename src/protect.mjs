// Locks a page's private content with a password, for a static host with no server.
// The content is encrypted at build time (PBKDF2-SHA256 key, AES-256-GCM) and only the
// encrypted bytes are published; members.js decrypts it in the browser with the password.
// The matching browser code is src/shared/members.js: keep the parameters in step.
import { randomBytes, pbkdf2Sync, createCipheriv } from 'node:crypto';

export const KDF_ITERATIONS = 200000;

export const normalizePassword = (p) => String(p).normalize('NFC').trim().toLowerCase();

export function encryptForPage(password, plaintext) {
  if (!password) throw new Error('encryptForPage needs a password');
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  // Not case-sensitive: phones often capitalize the first letter. members.js lowercases too.
  const key = pbkdf2Sync(normalizePassword(password), salt, KDF_ITERATIONS, 32, 'sha256');
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  // Web Crypto expects the 16-byte GCM tag appended to the ciphertext.
  const data = Buffer.concat([body, cipher.getAuthTag()]);
  return {
    v: 1,
    n: KDF_ITERATIONS,
    s: salt.toString('base64'),
    i: iv.toString('base64'),
    c: data.toString('base64'),
  };
}
