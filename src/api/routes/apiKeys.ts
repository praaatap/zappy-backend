import { Router } from "express";
import { authMiddleware } from "../middlewares/auth";
import { createApiKey, listApiKeys, deleteApiKey } from "../../controller/apiKeyController";
import { asyncHandler } from "../middlewares/errorHandler";

const router = Router();

router.use(authMiddleware);

router.post("/", asyncHandler(createApiKey));
router.get("/", asyncHandler(listApiKeys));
router.delete("/:id", asyncHandler(deleteApiKey));

export default router;
