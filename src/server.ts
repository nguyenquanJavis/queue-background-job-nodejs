import "dotenv/config";
import express from "express";
import { createBullBoard } from "@bull-board/api";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { BullMQAdapter } = require("@bull-board/api/bullMQAdapter");
import { ExpressAdapter } from "@bull-board/express";
import { allQueues } from "./config/queues";
import apiRouter from "./routes/api";
import { logger } from "./utils/logger";

const app = express();
app.use(express.json());

// ---------------------------------------------------------------------------
// Bull Board — visual queue monitoring dashboard at /admin/queues
// ---------------------------------------------------------------------------
const serverAdapter = new ExpressAdapter();
serverAdapter.setBasePath("/admin/queues");

createBullBoard({
  queues: allQueues.map((q) => new BullMQAdapter(q)),
  serverAdapter,
});

app.use("/admin/queues", serverAdapter.getRouter());

// ---------------------------------------------------------------------------
// API routes
// ---------------------------------------------------------------------------
app.use("/api", apiRouter);

// Root help page
app.get("/", (_req, res) => {
  res.json({
    message: "Queue & Background Jobs Demo",
    dashboard: "http://localhost:3000/admin/queues",
    endpoints: {
      email: {
        "POST /api/email/send": "Queue a single email (supports ?delay ms)",
        "POST /api/email/batch": "Queue multiple emails at once",
      },
      image: {
        "POST /api/image/upload": "Simulate upload → background processing",
      },
      notification: {
        "POST /api/notification/send": "Send a notification (push/sms/in-app)",
        "POST /api/notification/blast": "Queue N notifications (rate-limit demo)",
      },
      report: {
        "POST /api/report/generate": "On-demand or delayed report generation",
      },
      monitoring: {
        "GET /api/stats": "Queue counts by state",
        "GET /api/jobs/:queue/:jobId": "Live job status",
        "GET /api/dlq": "Dead-letter queue contents",
        "POST /api/dlq/:jobId/retry": "Re-enqueue from DLQ",
      },
    },
  });
});

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, () => {
  logger.info(`API server running on http://localhost:${PORT}`);
  logger.info(`Bull Board dashboard: http://localhost:${PORT}/admin/queues`);
  logger.info(`Run workers separately: yarn dev:worker`);
});
