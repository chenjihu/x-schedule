import { createHmac } from "node:crypto";

interface TokenPayload {
  sub: string;
  exp: number;
}

function encodeBase64Url(value: string): string {
  return Buffer.from(value, "utf8").toString("base64url");
}

function decodeBase64Url(value: string): string {
  return Buffer.from(value, "base64url").toString("utf8");
}

export class TokenService {
  constructor(
    private readonly secret: string,
    private readonly ttlHours: number
  ) {}

  createToken(userId: string): string {
    const payload: TokenPayload = {
      sub: userId,
      exp: Date.now() + this.ttlHours * 60 * 60 * 1000
    };
    const encodedPayload = encodeBase64Url(JSON.stringify(payload));
    const signature = this.sign(encodedPayload);
    return `${encodedPayload}.${signature}`;
  }

  verifyToken(token: string): TokenPayload | undefined {
    const [encodedPayload, providedSignature] = token.split(".");
    if (!encodedPayload || !providedSignature) {
      return undefined;
    }

    const expectedSignature = this.sign(encodedPayload);
    if (expectedSignature !== providedSignature) {
      return undefined;
    }

    const payload = JSON.parse(decodeBase64Url(encodedPayload)) as TokenPayload;
    if (payload.exp < Date.now()) {
      return undefined;
    }

    return payload;
  }

  private sign(encodedPayload: string): string {
    return createHmac("sha256", this.secret).update(encodedPayload).digest("base64url");
  }
}
