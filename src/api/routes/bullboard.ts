import { Router } from "express";
import { createBullBoard } from "@bull-board/api";
import { BullMQAdapter } from "@bull-board/api/bullMQAdapter";
import { ExpressAdapter } from "@bull-board/express";
import { zapQueue } from "../../core/queues/zapQueue";
import { systemQueue } from "../../core/queues/systemQueue";
import { authMiddleware } from "../middlewares/auth";

const serverAdapter = new ExpressAdapter();
serverAdapter.setBasePath("/admin/queues");

createBullBoard({
  queues: [
    new BullMQAdapter(zapQueue),
    new BullMQAdapter(systemQueue),
  ],
  serverAdapter,
});

const router = Router();

// Secure this route in production!
// router.use(authMiddleware); // Uncomment to secure

router.use("/", serverAdapter.getRouter());

export default router;
