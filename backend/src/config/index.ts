import "dotenv/config";

const port = Number(process.env.PORT);
const nodeEnv = process.env.NODE_ENV;
const rawCorsOrigins = process.env.CORS_ORIGINS;
const jwtSecret = process.env.JWT_SECRET;

const corsOrigins =
  rawCorsOrigins && rawCorsOrigins.trim().length > 0
    ? rawCorsOrigins.split(",").map((origin) => origin.trim())
    : ["http://localhost:3000"];

export const config = {
  port: Number.isFinite(port) ? port : 4000,
  nodeEnv: nodeEnv ?? "development",
  isDev: (nodeEnv ?? "development") === "development",
  corsOrigins,
  jwtSecret: jwtSecret?.trim() || "dev-chat-secret-change-me",
  jwtExpiresIn: "7d",
} as const;
