import type { Request, Response } from "express";
import { loginOrCreateUser } from "./auth.service.js";

type LoginBody = {
  username?: string;
};

export async function login(req: Request<unknown, unknown, LoginBody>, res: Response) {
  try {
    const username = req.body?.username;

    if (typeof username !== "string" || username.trim().length === 0) {
      return res.status(400).json({
        message: "username is required",
      });
    }

    const user = await loginOrCreateUser({ username });
    return res.status(200).json(user);
  } catch {
    return res.status(500).json({ message: "Internal server error" });
  }
}
