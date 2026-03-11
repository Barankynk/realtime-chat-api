import type { NextFunction, Request, Response } from "express";
import { verifyAuthToken } from "../modules/auth/auth.token.js";

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const authorization = req.headers.authorization;

  if (!authorization || !authorization.startsWith("Bearer ")) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  const token = authorization.slice("Bearer ".length).trim();
  const payload = verifyAuthToken(token);

  if (!payload) {
    res.status(401).json({ message: "Invalid token" });
    return;
  }

  req.authUser = payload;
  next();
}
