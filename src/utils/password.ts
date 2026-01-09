import { randomBytes, pbkdf2Sync } from "crypto";

// Simple PBKDF2 helpers (synchronous for simplicity)
const ITERATIONS = 210000;
const KEYLEN = 32;
const DIGEST = "sha256";

export const hashPassword = (password: string) => {
  const salt = randomBytes(16).toString("base64");
  const derived = pbkdf2Sync(password, salt, ITERATIONS, KEYLEN, DIGEST).toString(
    "base64"
  );
  return `pbkdf2$${ITERATIONS}$${salt}$${derived}`;
};

export const verifyPassword = (password: string, stored: string) => {
  try {
    const [scheme, iterStr, salt, hash] = stored.split("$");
    if (scheme !== "pbkdf2") return false;
    const iter = Number(iterStr);
    const derived = pbkdf2Sync(password, salt, iter, KEYLEN, DIGEST).toString(
      "base64"
    );
    return derived === hash;
  } catch (err) {
    return false;
  }
};