import { Router, Request, Response } from "express";
import { aiService } from "../../core/services/ai";
import { authMiddleware } from "../middlewares/auth";
import { asyncHandler } from "../middlewares/errorHandler";
import { successResponse } from "../../core/utils/response";
import { z } from "zod";
import { validate } from "../middlewares/validate";

const router = Router();

const GenerateRequestSchema = z.object({
  prompt: z.string().min(5).max(500),
});

const DebugRequestSchema = z.object({
  runId: z.string(),
});

/**
 * POST /api/v1/ai/generate
 * Translates natural language into a suggested Zap JSON.
 */
router.post(
  "/generate",
  authMiddleware,
  validate(GenerateRequestSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const { prompt } = req.body;
    const suggestion = await aiService.generateWorkflowJSON(prompt);

    return successResponse(res, { suggestion }, "Workflow suggestion generated successfully");
  })
);

/**
 * POST /api/v1/ai/debug
 * AI analyze failed execution
 */
router.post(
  "/debug",
  authMiddleware,
  validate(DebugRequestSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const { runId } = req.body;
    const debug = await aiService.debugFailedExecution(runId);

    return successResponse(res, debug, "Execution analyzed successfully");
  })
);

/**
 * POST /api/v1/ai/optimize/:zapId
 * AI optimize workflow
 */
router.post(
  "/optimize/:zapId",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const { zapId } = req.params;
    const optimization = await aiService.optimizeWorkflow(zapId);

    return successResponse(res, optimization, "Workflow optimization complete");
  })
);

/**
 * POST /api/v1/ai/test-payload/:zapId
 * Generate test payloads for workflow
 */
router.post(
  "/test-payload/:zapId",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const { zapId } = req.params;
    const payload = await aiService.generateTestPayload(zapId);

    return successResponse(res, { payload }, "Test payload generated");
  })
);

/**
 * GET /api/v1/ai/templates/search
 * Semantic template search
 */
router.get(
  "/templates/search",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const { q, limit } = req.query;
    
    if (!q || typeof q !== "string") {
      return res.status(400).json({ error: "Query parameter 'q' is required" });
    }

    const templates = await aiService.searchTemplates(q, parseInt(limit as string) || 5);

    return successResponse(res, { templates }, "Template search complete");
  })
);

export default router;
