import { createHash, timingSafeEqual } from "node:crypto";

export const OWNER_COOKIE = "padho_owner";

export function ownerToken(): string | null {
  const key = process.env.OWNER_KEY;
  if (!key) return null;
  return createHash("sha256").update(`padho-owner:${key}`).digest("hex");
}

export function tokenFor(submittedKey: string): string {
  return createHash("sha256").update(`padho-owner:${submittedKey}`).digest("hex");
}

export function isOwnerToken(value: string | undefined | null): boolean {
  const expected = ownerToken();
  if (!expected || !value) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(value);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function cookieIsOwner(cookieHeader: string | null): boolean {
  if (!cookieHeader) return false;
  const hit = cookieHeader
    .split(/;\s*/)
    .find((c) => c.startsWith(`${OWNER_COOKIE}=`));
  return isOwnerToken(hit?.slice(OWNER_COOKIE.length + 1));
}
