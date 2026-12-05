import { hashPassword as hashCore, verifyPassword as verifyCore } from './passwordCore';

export function hashPassword(password: string): string {
  return hashCore(password);
}

export function verifyPassword(password: string, storedHash: string): boolean {
  return verifyCore(password, storedHash);
}
