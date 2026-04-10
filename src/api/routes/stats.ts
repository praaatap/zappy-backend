import { Router, Request, Response } from "express";
import { ExecutionService } from "../../services/ExecutionService";
import { authMiddleware } from "../middlewares/auth";
import { asyncHandler } from "../middlewares/errorHandler";
import { successResponse } from "../../core/utils/response";

const router = Router();

// Get global stats for the user dashboard
router.get(
  "/",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const stats = await ExecutionService.getUserStats(userId);
    return successResponse(res, { stats });
  })
);

export default router;
