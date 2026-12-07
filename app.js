import express from "express";
import morgan from "morgan";
import connect from "./db/db.js";
import userRoutes from "./routes/user.routes.js";
import cookieParser from "cookie-parser";
import cors from "cors";
import projectRoutes from "./routes/project.routes.js";
import connectionRoutes from "./routes/connection.routes.js";
import authRoutes from "./routes/auth.routes.js";
connect();

const app = express();

// Which websites may call this server: CLIENT_ORIGIN (comma-separated), or anything in development
export const allowedOrigins = (process.env.CLIENT_ORIGIN || "")
  .split(",").map(s => s.trim().replace(/\/$/, "")).filter(Boolean);
export const corsOrigin = allowedOrigins.length ? allowedOrigins : true;

// Behind Render's proxy: use the visitor's real IP for rate limits
app.set("trust proxy", 1);
app.use(cors({ origin: corsOrigin, credentials: true }));
app.use(express.json());
app.use(morgan("dev"));
app.use(cookieParser());

app.use(express.urlencoded({ extended: true }));
app.use("/users", userRoutes);
app.use("/projects", projectRoutes);
app.use("/connections", connectionRoutes);
app.use("/auth", authRoutes);

app.get("/", (req, res) => {
  res.send("ChatSphere server is running.");
});

// For uptime pingers (keeps a free server awake) and health checks
app.get("/health", (req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

export default app;
