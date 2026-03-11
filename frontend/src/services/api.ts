import type { Conversation, Message, PrivateConversation, User } from "@/types/chat";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.trim() || "http://localhost:4000";
const USER_STORAGE_KEY = "chat_user";
const TOKEN_STORAGE_KEY = "chat_token";

type LoginPayload = {
  username: string;
};

export type LoginResponse = {
  user: User;
  token: string;
};

function getAuthToken(): string {
  if (typeof window === "undefined") {
    return "";
  }

  return localStorage.getItem(TOKEN_STORAGE_KEY)?.trim() ?? "";
}

function getAuthHeaders(): HeadersInit {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function handleUnauthorized(): void {
  if (typeof window === "undefined") {
    return;
  }

  localStorage.removeItem(USER_STORAGE_KEY);
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  window.location.replace("/");
}

async function protectedFetch(
  path: string,
  init?: RequestInit
): Promise<Response> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      ...getAuthHeaders(),
      ...(init?.headers ?? {}),
    },
  });

  if (response.status === 401) {
    handleUnauthorized();
    throw new Error("Unauthorized");
  }

  return response;
}

export async function login(payload: LoginPayload): Promise<LoginResponse> {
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
  const response = await protectedFetch("/conversations", {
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
  const response = await protectedFetch(`/messages/${conversationId}`, {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Failed to fetch messages");
  }

  return response.json();
}

export async function getUsers(): Promise<User[]> {
  const response = await protectedFetch("/users", {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Failed to fetch users");
  }

  return response.json();
}

export async function createPrivateConversation(
  targetUserId: string
): Promise<PrivateConversation> {
  const response = await protectedFetch("/conversations/private", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ userId: targetUserId }),
  });

  if (!response.ok) {
    throw new Error("Failed to create private conversation");
  }

  return response.json();
}

export { API_BASE_URL };
