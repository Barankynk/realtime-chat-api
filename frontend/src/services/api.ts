import type { Conversation, Message, PrivateConversation, User } from "@/types/chat";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.trim() || "http://localhost:4000";

type LoginPayload = {
  username: string;
};

export async function login(payload: LoginPayload): Promise<User> {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error("Login failed");
  }

  return response.json();
}

export async function getConversations(): Promise<Conversation[]> {
  const response = await fetch(`${API_BASE_URL}/conversations`, {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Failed to fetch conversations");
  }

  return response.json();
}

export async function getConversationMessages(
  conversationId: string
): Promise<Message[]> {
  const response = await fetch(`${API_BASE_URL}/messages/${conversationId}`, {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Failed to fetch messages");
  }

  return response.json();
}

export async function getUsers(): Promise<User[]> {
  const response = await fetch(`${API_BASE_URL}/users`, {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Failed to fetch users");
  }

  return response.json();
}

export async function createPrivateConversation(
  currentUserId: string,
  targetUserId: string
): Promise<PrivateConversation> {
  const response = await fetch(`${API_BASE_URL}/conversations/private`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-user-id": currentUserId,
    },
    body: JSON.stringify({ userId: targetUserId }),
  });

  if (!response.ok) {
    throw new Error("Failed to create private conversation");
  }

  return response.json();
}

export { API_BASE_URL };
