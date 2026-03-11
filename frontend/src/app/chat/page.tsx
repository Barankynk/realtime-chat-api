"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  createPrivateConversation,
  getConversationMessages,
  getConversations,
  getUsers,
} from "@/services/api";
import { getSocket } from "@/services/socket";
import { formatChatTimestamp } from "@/utils";
import type {
  Conversation,
  ConversationParticipant,
  Message,
  User,
} from "@/types/chat";

const USER_STORAGE_KEY = "chat_user";
const TOKEN_STORAGE_KEY = "chat_token";

type UIConversation = Conversation & {
  participants?: ConversationParticipant[];
};

type PresenceUpdatePayload = {
  onlineUsers: string[];
};

type TypingUpdatePayload = {
  conversationId: string;
  userId: string;
  username: string;
  isTyping: boolean;
};

function getConversationTitle(conversation: UIConversation, currentUserId?: string): string {
  if (conversation.type === "PRIVATE" && conversation.participants && currentUserId) {
    const otherUser = conversation.participants.find(
      (participant) => participant.userId !== currentUserId
    );

    if (otherUser?.user.username) {
      return otherUser.user.username;
    }

    return "Private chat";
  }

  return conversation.name ?? "Untitled";
}

function getConversationPreview(conversation: UIConversation): string {
  return conversation.lastMessage?.content ?? "No messages yet";
}

function getConversationPreviewTime(conversation: UIConversation): string {
  if (!conversation.lastMessage?.createdAt) {
    return "";
  }

  return formatChatTimestamp(conversation.lastMessage.createdAt);
}

export default function ChatPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string>("");
  const [users, setUsers] = useState<User[]>([]);
  const [conversations, setConversations] = useState<UIConversation[]>([]);
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<string[]>([]);
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});
  const [messageInput, setMessageInput] = useState("");
  const [typingUser, setTypingUser] = useState<TypingUpdatePayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);

  const selectedConversation = useMemo(
    () => conversations.find((conversation) => conversation.id === selectedConversationId) ?? null,
    [conversations, selectedConversationId]
  );
  const roomConversations = useMemo(
    () => conversations.filter((conversation) => conversation.type === "PUBLIC"),
    [conversations]
  );
  const directMessageConversations = useMemo(
    () => conversations.filter((conversation) => conversation.type === "PRIVATE"),
    [conversations]
  );

  useEffect(() => {
    const rawUser = localStorage.getItem(USER_STORAGE_KEY);
    const rawToken = localStorage.getItem(TOKEN_STORAGE_KEY)?.trim() ?? "";

    if (!rawUser || !rawToken) {
      router.push("/");
      return;
    }

    try {
      const parsedUser = JSON.parse(rawUser) as User;
      setUser(parsedUser);
      setToken(rawToken);
    } catch {
      localStorage.removeItem(USER_STORAGE_KEY);
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      router.push("/");
    }
  }, [router]);

  useEffect(() => {
    async function loadConversations() {
      try {
        const data = await getConversations();
        setConversations(data);
        if (data.length > 0) {
          setSelectedConversationId((current) => current ?? data[0].id);
        }
      } catch {
        setError("Conversation listesi yuklenemedi.");
      }
    }

    loadConversations();
  }, []);

  useEffect(() => {
    if (!user) {
      return;
    }
    const currentUserId = user.id;

    async function loadUsers() {
      try {
        const data = await getUsers();
        setUsers(data.filter((item) => item.id !== currentUserId));
      } catch {
        setError("Kullanici listesi yuklenemedi.");
      }
    }

    loadUsers();
  }, [user]);

  useEffect(() => {
    if (!user || !token) {
      return;
    }

    const socket = getSocket(token);
    const handlePresenceUpdate = (payload: PresenceUpdatePayload) => {
      setOnlineUsers(payload.onlineUsers ?? []);
    };

    socket.on("presence:update", handlePresenceUpdate);

    return () => {
      socket.off("presence:update", handlePresenceUpdate);
    };
  }, [user, token]);

  useEffect(() => {
    if (!selectedConversationId || !user || !token) {
      setMessages([]);
      setTypingUser(null);
      return;
    }

    const conversationId = selectedConversationId;

    async function loadMessages() {
      try {
        const data = await getConversationMessages(conversationId);
        setMessages(data);
      } catch {
        setError("Mesajlar yuklenemedi.");
      }
    }

    loadMessages();

    const socket = getSocket(token);
    socket.emit("conversation:join", { conversationId });

    const handleNewMessage = (incoming: Message) => {
      if (incoming.conversationId !== conversationId) {
        setUnreadCounts((previous) => ({
          ...previous,
          [incoming.conversationId]: (previous[incoming.conversationId] ?? 0) + 1,
        }));
        return;
      }

      setMessages((previous) => [...previous, incoming]);
    };

    const handleTypingUpdate = (payload: TypingUpdatePayload) => {
      if (payload.conversationId !== conversationId) {
        return;
      }

      if (!payload.isTyping) {
        setTypingUser((current) => (current?.userId === payload.userId ? null : current));
        return;
      }

      setTypingUser(payload);
    };

    socket.on("message:new", handleNewMessage);
    socket.on("typing:update", handleTypingUpdate);

    return () => {
      socket.off("message:new", handleNewMessage);
      socket.off("typing:update", handleTypingUpdate);
      setTypingUser(null);
    };
  }, [selectedConversationId, user, token]);

  function handleLogout() {
    localStorage.removeItem(USER_STORAGE_KEY);
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    router.push("/");
  }

  function handleSelectConversation(conversationId: string) {
    if (user && selectedConversationId && isTypingRef.current) {
      const socket = getSocket(token);
      socket.emit("typing:stop", {
        conversationId: selectedConversationId,
      });
      isTypingRef.current = false;
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }

    setSelectedConversationId(conversationId);
    setUnreadCounts((previous) => ({
      ...previous,
      [conversationId]: 0,
    }));
    setMessageInput("");
    setTypingUser(null);
  }

  async function handleStartPrivateChat(targetUserId: string) {
    if (!user) {
      return;
    }

    setError(null);

    try {
      const conversation = await createPrivateConversation(targetUserId);

      setConversations((previous) => {
        const exists = previous.some((item) => item.id === conversation.id);
        if (exists) {
          return previous.map((item) =>
            item.id === conversation.id ? { ...item, ...conversation } : item
          );
        }
        return [conversation, ...previous];
      });

      setSelectedConversationId(conversation.id);
      setUnreadCounts((previous) => ({
        ...previous,
        [conversation.id]: 0,
      }));

      const socket = getSocket(token);
      socket.emit("conversation:join", { conversationId: conversation.id });

      const history = await getConversationMessages(conversation.id);
      setMessages(history);
      setMessageInput("");
    } catch {
      setError("Private chat olusturulamadi.");
    }
  }

  function handleSubmitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!user || !selectedConversationId) {
      return;
    }

    const trimmedContent = messageInput.trim();
    if (!trimmedContent) {
      return;
    }

    const socket = getSocket(token);

    if (isTypingRef.current) {
      socket.emit("typing:stop", {
        conversationId: selectedConversationId,
      });
      isTypingRef.current = false;
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }

    socket.emit("message:send", {
      conversationId: selectedConversationId,
      content: trimmedContent,
    });

    setMessageInput("");
  }

  function handleMessageInputChange(value: string) {
    setMessageInput(value);

    if (!user || !selectedConversationId) {
      return;
    }

    const socket = getSocket(token);
    const isNowTyping = value.trim().length > 0;

    if (isNowTyping && !isTypingRef.current) {
      socket.emit("typing:start", {
        conversationId: selectedConversationId,
      });
      isTypingRef.current = true;
    }

    if (!isNowTyping && isTypingRef.current) {
      socket.emit("typing:stop", {
        conversationId: selectedConversationId,
      });
      isTypingRef.current = false;
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }

    if (isNowTyping) {
      typingTimeoutRef.current = setTimeout(() => {
        if (!isTypingRef.current) {
          return;
        }

        socket.emit("typing:stop", {
          conversationId: selectedConversationId,
        });
        isTypingRef.current = false;
      }, 1200);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 p-3 md:p-6">
      <div className="mx-auto h-[calc(100vh-1.5rem)] md:h-[calc(100vh-3rem)] max-w-7xl bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-[340px_1fr] min-h-0">
        <aside className="border-r border-slate-200/90 bg-slate-50/60 p-4 md:p-5 flex flex-col gap-4 min-h-0 h-full">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200/90">
            <h2 className="text-lg font-semibold text-slate-900">Chat</h2>
            <button
              onClick={handleLogout}
              className="text-sm text-slate-600 hover:text-slate-900 transition-colors"
            >
              Cikis
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-1">
              Current User
            </p>
            <p className="text-sm font-medium text-slate-700 truncate">
              {user ? user.username : "Kullanici yukleniyor..."}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shrink-0">
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-3">
              Conversations
            </h3>
            <div className="space-y-4">
              <div>
                <h4 className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-2.5">
                  Rooms
                </h4>
                <div className="space-y-2.5">
                  {roomConversations.map((conversation) => {
                    const isActive = conversation.id === selectedConversationId;
                    const unreadCount = unreadCounts[conversation.id] ?? 0;
                    return (
                      <button
                        key={conversation.id}
                        onClick={() => handleSelectConversation(conversation.id)}
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-all ${
                          isActive
                            ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                            : "bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-medium truncate pr-1">
                            {getConversationTitle(conversation, user?.id)}
                          </span>
                          {unreadCount > 0 ? (
                            <span className="h-5 min-w-5 px-1.5 rounded-full bg-emerald-500 text-white text-[11px] leading-5 text-center shrink-0">
                              {unreadCount}
                            </span>
                          ) : (
                            <span
                              className={`text-[11px] shrink-0 mt-0.5 ${
                                isActive ? "text-slate-200/90" : "text-slate-400"
                              }`}
                            >
                              {getConversationPreviewTime(conversation)}
                            </span>
                          )}
                        </div>
                        <p
                          className={`text-xs mt-1 truncate ${
                            isActive ? "text-slate-200/95" : "text-slate-500"
                          }`}
                        >
                          {getConversationPreview(conversation)}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h4 className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-2.5">
                  Direct Messages
                </h4>
                <div className="space-y-2.5">
                  {directMessageConversations.map((conversation) => {
                    const isActive = conversation.id === selectedConversationId;
                    const unreadCount = unreadCounts[conversation.id] ?? 0;
                    return (
                      <button
                        key={conversation.id}
                        onClick={() => handleSelectConversation(conversation.id)}
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-all ${
                          isActive
                            ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                            : "bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-medium truncate pr-1">
                            {getConversationTitle(conversation, user?.id)}
                          </span>
                          {unreadCount > 0 ? (
                            <span className="h-5 min-w-5 px-1.5 rounded-full bg-emerald-500 text-white text-[11px] leading-5 text-center shrink-0">
                              {unreadCount}
                            </span>
                          ) : (
                            <span
                              className={`text-[11px] shrink-0 mt-0.5 ${
                                isActive ? "text-slate-200/90" : "text-slate-400"
                              }`}
                            >
                              {getConversationPreviewTime(conversation)}
                            </span>
                          )}
                        </div>
                        <p
                          className={`text-xs mt-1 truncate ${
                            isActive ? "text-slate-200/95" : "text-slate-500"
                          }`}
                        >
                          {getConversationPreview(conversation)}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3.5 min-h-0 flex-1 flex flex-col">
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-3">
              Users
            </h3>
            <div className="space-y-2.5 overflow-y-auto pr-1 min-h-0 flex-1">
              {users.map((targetUser) => (
                <button
                  key={targetUser.id}
                  onClick={() => handleStartPrivateChat(targetUser.id)}
                  className="w-full text-left px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-colors"
                >
                  <span className="inline-flex items-center gap-2.5 w-full">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${
                        onlineUsers.includes(targetUser.id)
                          ? "bg-green-500"
                          : "bg-slate-400"
                      }`}
                    />
                    <span className="truncate">{targetUser.username}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </aside>

        <section className="flex flex-col h-full min-h-0 bg-white">
          <header className="border-b border-slate-200 px-5 py-4">
            <h3 className="font-semibold text-slate-900 text-[15px] md:text-base">
              {selectedConversation
                ? getConversationTitle(selectedConversation, user?.id)
                : "Conversation sec"}
            </h3>
            {typingUser ? (
              <p className="text-xs text-slate-500 mt-1.5">{typingUser.username} is typing...</p>
            ) : null}
          </header>

          <div className="flex-1 min-h-0 overflow-y-auto px-4 md:px-5 py-4 space-y-3.5 bg-slate-50/40">
            {messages.length === 0 ? (
              <p className="text-sm text-slate-500 bg-white border border-slate-200 rounded-xl px-3 py-2 inline-block">
                Bu odada henuz mesaj yok.
              </p>
            ) : (
              messages.map((message) => {
                const isOwnMessage = message.sender.id === user?.id;
                return (
                  <div key={message.id} className={`flex ${isOwnMessage ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-[85%] rounded-2xl border px-3.5 py-2.5 ${
                        isOwnMessage
                          ? "bg-slate-900 text-white border-slate-900"
                          : "bg-white text-slate-900 border-slate-200"
                      }`}
                    >
                      <div
                        className={`text-[11px] mb-1 ${
                          isOwnMessage ? "text-slate-200" : "text-slate-500"
                        }`}
                      >
                        {message.sender.username} - {formatChatTimestamp(message.createdAt)}
                      </div>
                      <p className="text-sm break-words">{message.content}</p>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={handleSubmitMessage}
            className="border-t border-slate-200 bg-white p-3.5 md:p-4 flex gap-2.5 shrink-0"
          >
            <input
              value={messageInput}
              onChange={(event) => handleMessageInputChange(event.target.value)}
              placeholder="Mesaj yaz..."
              className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 outline-none focus:ring-2 focus:ring-slate-300 bg-white"
            />
            <button
              type="submit"
              className="rounded-xl bg-slate-900 text-white px-4.5 py-2.5 font-medium hover:bg-slate-800 transition-colors"
            >
              Gonder
            </button>
          </form>

          {error ? <p className="px-4 pb-3 text-sm text-red-600">{error}</p> : null}
        </section>
      </div>
    </main>
  );
}
