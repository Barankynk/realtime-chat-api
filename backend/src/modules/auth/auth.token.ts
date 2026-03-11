import jwt from "jsonwebtoken";
import { config } from "../../config/index.js";

export type AuthTokenPayload = {
  userId: string;
  username: string;
};

export function signAuthToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

export function verifyAuthToken(token: string): AuthTokenPayload | null {
  try {
    const decoded = jwt.verify(token, config.jwtSecret);

    if (!decoded || typeof decoded !== "object") {
      return null;
    }

    const userId = "userId" in decoded ? String(decoded.userId) : "";
    const username = "username" in decoded ? String(decoded.username) : "";

    if (!userId || !username) {
      return null;
    }

    return { userId, username };
  } catch {
    return null;
  }
}
