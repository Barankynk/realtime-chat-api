export function formatChatTimestamp(date: string): string {
  const value = new Date(date);

  if (Number.isNaN(value.getTime())) {
    return "";
  }

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const messageDay = new Date(value.getFullYear(), value.getMonth(), value.getDate());

  const dayDiff = Math.floor((today.getTime() - messageDay.getTime()) / 86400000);

  if (dayDiff === 0) {
    return value.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  if (dayDiff === 1) {
    return "Yesterday";
  }

  return value.toLocaleDateString([], { day: "numeric", month: "short" });
}
