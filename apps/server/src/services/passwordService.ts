import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export class PasswordService {
  hashPassword(password: string): string {
    const salt = randomBytes(16).toString("hex");
    const hash = scryptSync(password, salt, 64).toString("hex");
    return `${salt}:${hash}`;
  }

  verifyPassword(password: string, storedHash: string): boolean {
    const [salt, expectedHash] = storedHash.split(":");
    if (!salt || !expectedHash) {
      return false;
    }

    const actualHash = scryptSync(password, salt, 64);
    const expectedBuffer = Buffer.from(expectedHash, "hex");
    if (actualHash.length !== expectedBuffer.length) {
      return false;
    }

    return timingSafeEqual(actualHash, expectedBuffer);
  }
}
