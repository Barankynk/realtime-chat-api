"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { login } from "@/services/api";
import type { User } from "@/types/chat";

const USER_STORAGE_KEY = "chat_user";
const TOKEN_STORAGE_KEY = "chat_token";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedUsername = username.trim();
    if (!trimmedUsername) {
      setError("Username zorunludur.");
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const { user, token }: { user: User; token: string } = await login({
        username: trimmedUsername,
      });
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
      router.push("/chat");
    } catch {
      setError("Giris basarisiz. Lütfen tekrar deneyin.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6 shadow-sm">
        <h1 className="text-2xl font-semibold text-slate-900 mb-2">Realtime Chat</h1>
        <p className="text-sm text-slate-600 mb-6">Username ile giris yap.</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder="username"
            className="w-full rounded-md border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:ring-slate-300"
          />

          {error ? <p className="text-sm text-red-600">{error}</p> : null}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full rounded-md bg-slate-900 text-white py-2 font-medium disabled:opacity-60"
          >
            {isLoading ? "Giris yapiliyor..." : "Giris Yap"}
          </button>
        </form>
      </div>
    </main>
  );
}
