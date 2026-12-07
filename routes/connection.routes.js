import { Router } from "express";
import { body } from "express-validator";
import * as authMiddleware from "../middleware/auth.middleware.js";
import * as connectionController from "../controllers/connection.controller.js";

const router = Router();

router.get("/", authMiddleware.authUser, connectionController.listConnections);

router.post(
  "/request",
  authMiddleware.authUser,
  body("code").isString(),
  connectionController.sendRequest
);

router.post("/block/:userId", authMiddleware.authUser, connectionController.blockUser);
router.delete("/block/:userId", authMiddleware.authUser, connectionController.unblockUser);
router.delete("/:id/chat", authMiddleware.authUser, connectionController.deleteChat);
router.post("/:id/accept", authMiddleware.authUser, connectionController.acceptRequest);
router.delete("/:id", authMiddleware.authUser, connectionController.removeRequest);
router.get("/:id/messages", authMiddleware.authUser, connectionController.getMessages);

export default router;
