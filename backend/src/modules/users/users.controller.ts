import type { Request, Response } from "express";
import { getUsers } from "./users.service.js";

export async function listUsers(_req: Request, res: Response) {
  try {
    const users = await getUsers();
    return res.status(200).json(users);
  } catch {
    return res.status(500).json({ message: "Internal server error" });
  }
}
