import "server-only";

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

function key() {
  const value = process.env.PAYMENT_CREDENTIALS_ENCRYPTION_KEY;
  if (!value) throw new Error("PAYMENT_CREDENTIALS_ENCRYPTION_KEY belum dikonfigurasi.");
  const raw = Buffer.from(value, "base64");
  if (raw.length !== 32) throw new Error("PAYMENT_CREDENTIALS_ENCRYPTION_KEY harus berupa base64 32-byte key.");
  return raw;
}

export function encryptPaymentSecret(secret: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const encrypted = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), encrypted].map((part) => part.toString("base64")).join(".");
}

export function decryptPaymentSecret(value: string) {
  const [iv, tag, encrypted] = value.split(".").map((part) => Buffer.from(part, "base64"));
  const decipher = createDecipheriv("aes-256-gcm", key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
}
