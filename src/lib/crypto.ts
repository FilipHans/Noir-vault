/**
 * Zero-Knowledge crypto helpers built on Web Crypto API.
 *
 * Architecture:
 *  - Master password never leaves the browser.
 *  - PBKDF2-SHA256 with a per-user salt derives a 256-bit AES-GCM key.
 *  - Each vault item is encrypted with AES-GCM (96-bit random IV).
 *  - The server stores only ciphertext, IV, and the user's salt — no
 *    plaintext, no derived key, no hash of the master password.
 */

const PBKDF2_ITERATIONS = 600_000;
const KEY_LENGTH = 256;
const VERIFIER_PLAINTEXT = "zk-vault::ok";

const enc = new TextEncoder();
const dec = new TextDecoder();

export function toBase64(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = "";
  for (let i = 0; i < arr.length; i++) s += String.fromCharCode(arr[i]);
  return btoa(s);
}

export function fromBase64(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export function randomBytes(n: number): Uint8Array {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return a;
}

export async function deriveKey(
  masterPassword: string,
  saltB64: string,
  iterations = PBKDF2_ITERATIONS,
): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(masterPassword),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: fromBase64(saltB64) as BufferSource,
      iterations,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: KEY_LENGTH },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptJSON(
  key: CryptoKey,
  data: unknown,
): Promise<{ ciphertext: string; iv: string }> {
  const iv = randomBytes(12);
  const plaintext = enc.encode(JSON.stringify(data));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv as BufferSource }, key, plaintext as BufferSource);
  return { ciphertext: toBase64(ct), iv: toBase64(iv) };
}

export async function decryptJSON<T = unknown>(
  key: CryptoKey,
  ciphertextB64: string,
  ivB64: string,
): Promise<T> {
  const pt = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64(ivB64) as BufferSource },
    key,
    fromBase64(ciphertextB64) as BufferSource,
  );
  return JSON.parse(dec.decode(pt)) as T;
}

/** Build the salt + encrypted verifier blob used at signup. */
export async function createCryptoProfile(masterPassword: string) {
  const salt = randomBytes(16);
  const saltB64 = toBase64(salt);
  const key = await deriveKey(masterPassword, saltB64);
  const verifier = await encryptJSON(key, VERIFIER_PLAINTEXT);
  return {
    kdf_salt: saltB64,
    verifier_ciphertext: verifier.ciphertext,
    verifier_iv: verifier.iv,
    kdf_iterations: PBKDF2_ITERATIONS,
    key,
  };
}

/** Verify a master password against a stored verifier; returns derived key on success. */
export async function unlockWithMasterPassword(
  masterPassword: string,
  profile: {
    kdf_salt: string;
    verifier_ciphertext: string;
    verifier_iv: string;
    kdf_iterations: number;
  },
): Promise<CryptoKey> {
  const key = await deriveKey(masterPassword, profile.kdf_salt, profile.kdf_iterations);
  const plain = await decryptJSON<string>(key, profile.verifier_ciphertext, profile.verifier_iv);
  if (plain !== VERIFIER_PLAINTEXT) throw new Error("Verifier mismatch");
  return key;
}

/** Cryptographically strong password generator. */
export function generatePassword(
  length = 20,
  opts: { upper?: boolean; lower?: boolean; digits?: boolean; symbols?: boolean } = {},
): string {
  const { upper = true, lower = true, digits = true, symbols = true } = opts;
  let alphabet = "";
  if (lower) alphabet += "abcdefghijklmnopqrstuvwxyz";
  if (upper) alphabet += "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  if (digits) alphabet += "0123456789";
  if (symbols) alphabet += "!@#$%^&*()-_=+[]{};:,.?/~";
  if (!alphabet) alphabet = "abcdefghijklmnopqrstuvwxyz";
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

export type VaultItemPlain = {
  name: string;
  username: string;
  password: string;
  url?: string;
  notes?: string;
};
