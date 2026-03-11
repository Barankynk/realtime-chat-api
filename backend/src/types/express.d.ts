import type { AuthTokenPayload } from "../modules/auth/auth.token.js";

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthTokenPayload;
    }
  }
}

export {};
