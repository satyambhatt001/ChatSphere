import { Router } from "express";
import * as auth from "../controllers/auth.controller.js";
import { rateLimit } from "../middleware/rateLimit.middleware.js";

const router = Router();

// Per-IP limits on top of the per-code limits in the OTP service
const sendLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 10 });
const checkLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 30 });

router.post("/register", sendLimit, auth.register);
router.post("/login", sendLimit, auth.login);
router.post("/forgot", sendLimit, auth.forgot);
router.post("/resend", sendLimit, auth.resend);
router.post("/verify", checkLimit, auth.verify);
router.post("/reset", checkLimit, auth.reset);

export default router;
