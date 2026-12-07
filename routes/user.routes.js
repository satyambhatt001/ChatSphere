import { Router } from "express";
import * as userController from "../controllers/user.controller.js";
import * as authMiddleware from "../middleware/auth.middleware.js";

const router = Router();

router.get('/profile',authMiddleware.authUser,userController.profileController);
router.get('/logout',authMiddleware.authUser,userController.logoutController);
router.patch('/me', authMiddleware.authUser, userController.updateProfile);
router.post('/me/password', authMiddleware.authUser, userController.changePassword);
router.get('/me/export', authMiddleware.authUser, userController.exportMyData);
router.delete('/me', authMiddleware.authUser, userController.deleteAccount);

export default router;
