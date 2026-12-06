import { randomBytes } from "node:crypto";
import { compare, hash } from "bcryptjs";

// bcryptjs is a pure-JS bcrypt (same algorithm and hash format, no native build).
const ROUNDS = 12;

export function hashPassword(password: string): Promise<string> {
  return hash(password, ROUNDS);
}

export function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  return compare(password, passwordHash);
}

// A real hash of a random value, compared against when the email is unknown,
// so login takes the same time whether or not the account exists.
let dummyHash: Promise<string> | undefined;

export async function verifyAgainstDummy(password: string): Promise<false> {
  dummyHash ??= hash(randomBytes(16).toString("hex"), ROUNDS);
  await compare(password, await dummyHash);
  return false;
}
