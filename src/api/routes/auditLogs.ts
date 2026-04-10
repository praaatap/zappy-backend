import { Router } from "express";
import { authMiddleware } from "../middlewares/auth";
import { listAuditLogs, getZapAuditLogs } from "../../controller/auditLogController";
import { asyncHandler } from "../middlewares/errorHandler";

const router = Router();

router.use(authMiddleware);

router.get("/", asyncHandler(listAuditLogs));
router.get("/zap/:zapId", asyncHandler(getZapAuditLogs));

export default router;
