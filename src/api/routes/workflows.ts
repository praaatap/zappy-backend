import { Router, Request, Response } from "express";
import { ZapService } from "../../services/ZapService";
import { ExecutionService } from "../../services/ExecutionService";
import { authMiddleware } from "../middlewares/auth";
import { asyncHandler } from "../middlewares/errorHandler";
import { validate } from "../middlewares/validate";
import { CreateZapSchema, UpdateZapSchema } from "../../validators/zap.validator";
import { successResponse } from "../../core/utils/response";

const router = Router();

// Get all zaps for a user
router.get(
  "/",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const status = req.query.status as string | undefined;

    const userZaps = await ZapService.getUserZaps(userId, status);
    return successResponse(res, { workflows: userZaps, total: userZaps.length });
  })
);

// Get single zap
router.get(
  "/:id",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const id = req.params["id"] as string;

    const zap = await ZapService.getZapById(id, userId);
    return successResponse(res, { workflow: zap });
  })
);

// Get zap analytics (Enterprise Feature)
router.get(
  "/:id/analytics",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const id = req.params["id"] as string;

    const stats = await ExecutionService.getUserStats(userId); // Basic for now
    return successResponse(res, { stats });
  })
);

// Create a new Zap
router.post(
  "/",
  authMiddleware,
  validate(CreateZapSchema), // Note: CreateZapSchema expects { body, query, params } in my generic validate middleware
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const createdZap = await ZapService.createZap(userId, req.body);
    return successResponse(res, { workflow: createdZap }, "Workflow created successfully");
  })
);

// Update zap
router.put(
  "/:id",
  authMiddleware,
  validate(UpdateZapSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const id = req.params["id"] as string;

    const updated = await ZapService.updateZap(id, userId, req.body);
    return successResponse(res, { workflow: updated }, "Workflow updated successfully");
  })
);

// Delete zap
router.delete(
  "/:id",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const id = req.params["id"] as string;

    await ZapService.deleteZap(id, userId);
    return successResponse(res, null, "Workflow deleted successfully");
  })
);

export default router;
