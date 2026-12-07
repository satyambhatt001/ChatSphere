import { Router } from "express";
import { body } from "express-validator";
import * as projectController from "../controllers/project.controller.js";
import * as authMiddleware from "../middleware/auth.middleware.js";

const router = Router();

router.post(
  "/create",
  authMiddleware.authUser,
  body("name").isString().withMessage("Name is required"),
  projectController.createProject
);

router.put(
  "/add-user-by-code",
  authMiddleware.authUser,
  body("projectId").isString().withMessage("Project ID is required"),
  body("code").isString().withMessage("ID is required"),
  projectController.addUserByCode
);

router.get("/all", authMiddleware.authUser, projectController.getAllProject);

router.patch("/:projectId", authMiddleware.authUser, projectController.renameProject);
router.delete("/:projectId", authMiddleware.authUser, projectController.deleteProject);
router.post("/:projectId/leave", authMiddleware.authUser, projectController.leaveProject);
router.delete("/:projectId/members/:userId", authMiddleware.authUser, projectController.removeMember);
router.post("/:projectId/members/:userId/block", authMiddleware.authUser, projectController.blockMember);
router.delete("/:projectId/blocked/:userId", authMiddleware.authUser, projectController.unblockMember);

router.put(
  "/add-user",
  authMiddleware.authUser,
  body("projectId").isString().withMessage("project ID is required"),
  body("users")
    .isArray({ min: 1 })
    .withMessage("User must be an array of strings")
    .bail()
    .custom((users) => users.every((user) => typeof user === "string"))
    .withMessage("Each user must be a string"),
  projectController.addUserToProject
);

router.get(
  "/get-project/:projectId",
  authMiddleware.authUser,
  projectController.getProjectById
);

router.put(
  "/update-file-tree",
  authMiddleware.authUser,
  body("projectId").isString().withMessage("Project ID is required"),
  body("fileTree").isObject().withMessage("File Tree is required"),
  projectController.updateFileTree
);

router.get(
  "/messages/:projectId",
  authMiddleware.authUser,
  projectController.getProjectMessages
);

export default router;
