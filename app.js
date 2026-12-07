import express from "express";
import morgan from "morgan";
import connect from "./db/db.js";
import userRoutes from "./routes/user.routes.js";
import cookieParser from "cookie-parser";
import cors from "cors";
import projectRoutes from "./routes/project.routes.js";
import aiRoutes from "./routes/ai.routes.js"
import connectionRoutes from "./routes/connection.routes.js";
import authRoutes from "./routes/auth.routes.js";
connect();

const app = express();

app.use(cors());
app.use(express.json());
app.use(morgan("dev"));
app.use(cookieParser());

app.use(express.urlencoded({ extended: true }));
app.use("/users", userRoutes);
app.use("/projects", projectRoutes);
app.use("/ai",aiRoutes);
app.use("/connections", connectionRoutes);
app.use("/auth", authRoutes);

app.get("/", (req, res) => {
  res.send("Going good!!");
});

export default app;
