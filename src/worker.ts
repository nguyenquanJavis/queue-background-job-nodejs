/**
 * Worker process — runs separately from the API server.
 * In production, scale this horizontally without touching the API.
 */
import "dotenv/config";
import { Worker } from "bullmq";
import { redisConnection } from "./config/redis";
import {
  emailQueue,
  imageQueue,
  notificationQueue,
  reportQueue,
} from "./config/queues";
import { processEmailJob, onEmailFailed } from "./workers/emailWorker";
import { processImageJob } from "./workers/imageWorker";
import { processNotificationJob } from "./workers/notificationWorker";
import { processReportJob } from "./workers/reportWorker";
import { logger } from "./utils/logger";

// ---------------------------------------------------------------------------
// Workers
// ---------------------------------------------------------------------------

const emailWorker = new Worker("email", processEmailJob, {
  connection: redisConnection,
  concurrency: 5, // process 5 emails in parallel
});

const imageWorker = new Worker("image-processing", processImageJob, {
  connection: redisConnection,
  concurrency: 2, // heavy CPU — keep concurrency low
  limiter: {
    max: 10,    // max 10 jobs
    duration: 60_000, // per minute (rate limiting)
  },
});

const notificationWorker = new Worker(
  "notification",
  processNotificationJob,
  {
    connection: redisConnection,
    concurrency: 20, // lightweight — high concurrency is fine
  }
);

const reportWorker = new Worker("report", processReportJob, {
  connection: redisConnection,
  concurrency: 1, // serialized — DB-heavy queries
});

// ---------------------------------------------------------------------------
// Event listeners
// ---------------------------------------------------------------------------

function attachListeners(worker: Worker, name: string): void {
  worker.on("completed", (job) => {
    logger.info(`[${name}] job ${job.id} completed`, {
      attempt: job.attemptsMade,
    });
  });

  worker.on("failed", (job, err) => {
    const remaining =
      (job?.opts?.attempts ?? 1) - (job?.attemptsMade ?? 0);
    if (remaining > 0) {
      logger.warn(`[${name}] job ${job?.id} failed — ${remaining} attempts left`, {
        err: err.message,
      });
    } else {
      logger.error(`[${name}] job ${job?.id} permanently failed`, {
        err: err.message,
      });
    }
  });

  worker.on("progress", (job, progress) => {
    logger.info(`[${name}] job ${job.id} progress: ${progress}%`);
  });
}

attachListeners(emailWorker, "EMAIL");
attachListeners(imageWorker, "IMAGE");
attachListeners(notificationWorker, "NOTIFY");
attachListeners(reportWorker, "REPORT");

emailWorker.on("failed", onEmailFailed);

// ---------------------------------------------------------------------------
// Cron / Scheduled Jobs via QueueScheduler + repeatable jobs
// ---------------------------------------------------------------------------

async function scheduleCronJobs(): Promise<void> {
  // Daily summary report at 08:00 every day
  await reportQueue.add(
    "daily-summary",
    {
      reportType: "daily-summary",
      targetEmail: "admin@example.com",
    },
    {
      repeat: { pattern: "0 8 * * *" }, // cron syntax
      jobId: "cron:daily-summary", // stable ID prevents duplicates on restart
    }
  );

  // Weekly stats every Monday at 09:00
  await reportQueue.add(
    "weekly-stats",
    {
      reportType: "weekly-stats",
      targetEmail: "admin@example.com",
    },
    {
      repeat: { pattern: "0 9 * * 1" },
      jobId: "cron:weekly-stats",
    }
  );

  logger.info("Cron jobs scheduled");
}

scheduleCronJobs().catch((err) =>
  logger.error("Failed to schedule cron jobs", { err })
);

// ---------------------------------------------------------------------------
// Graceful shutdown
// ---------------------------------------------------------------------------

async function shutdown(): Promise<void> {
  logger.info("Shutting down workers...");
  await Promise.all([
    emailWorker.close(),
    imageWorker.close(),
    notificationWorker.close(),
    reportWorker.close(),
  ]);
  process.exit(0);
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

logger.info("All workers started and listening for jobs");
