import type { Request, Response } from "express";
import {
  findOrCreatePrivateConversation,
  getPublicConversations,
} from "./conversations.service.js";

export async function getConversations(_req: Request, res: Response) {
  try {
    const conversations = await getPublicConversations();
    return res.status(200).json(conversations);
  } catch {
    return res.status(500).json({ message: "Internal server error" });
  }
}

type CreatePrivateConversationBody = {
  userId?: string;
};

export async function createPrivateConversation(
  req: Request<unknown, unknown, CreatePrivateConversationBody>,
  res: Response
) {
  try {
    const currentUserId = String(req.headers["x-user-id"] ?? "").trim();
    const targetUserId = req.body?.userId?.trim();

    if (!currentUserId) {
      return res.status(400).json({ message: "x-user-id header is required" });
    }

    if (!targetUserId) {
      return res.status(400).json({ message: "userId is required" });
    }

    if (currentUserId === targetUserId) {
      return res.status(400).json({ message: "Cannot create private chat with yourself" });
    }

    const conversation = await findOrCreatePrivateConversation(currentUserId, targetUserId);

    if (!conversation) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.status(200).json(conversation);
  } catch {
    return res.status(500).json({ message: "Internal server error" });
  }
}
