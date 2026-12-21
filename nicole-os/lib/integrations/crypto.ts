import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * AES-256-GCM for OAuth tokens at rest. The key (TOKEN_ENCRYPTION_KEY, 32 bytes, base64)
 * lives only in server environment variables. Format: v1.<iv>.<tag>.<ciphertext>, base64url.
 * Generate a key with: openssl rand -base64 32
 */

export function encryptionConfigured(): boolean {
  return key() !== null;
}

function key(): Buffer | null {
  const raw = process.env.TOKEN_ENCRYPTION_KEY;
  if (!raw) return null;
  const k = Buffer.from(raw, "base64");
  return k.length === 32 ? k : null;
}

function requireKey(): Buffer {
  const k = key();
  if (!k) throw new Error("TOKEN_ENCRYPTION_KEY is missing or not 32 bytes (base64). Generate one with: openssl rand -base64 32");
  return k;
}

export function encryptJSON(value: unknown): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", requireKey(), iv);
  const ct = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), ct.toString("base64url")].join(".");
}

export function decryptJSON<T>(blob: string): T {
  const [v, iv, tag, ct] = blob.split(".");
  if (v !== "v1" || !iv || !tag || !ct) throw new Error("Unrecognised token format");
  const d = createDecipheriv("aes-256-gcm", requireKey(), Buffer.from(iv, "base64url"));
  d.setAuthTag(Buffer.from(tag, "base64url"));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(ct, "base64url")), d.final()]).toString("utf8")) as T;
}
