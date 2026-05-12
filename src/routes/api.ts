import { Router, Request, Response } from "express";
import {
  emailQueue,
  imageQueue,
  notificationQueue,
  reportQueue,
  deadLetterQueue,
} from "../config/queues";
import { logger } from "../utils/logger";

const router = Router();

// ---------------------------------------------------------------------------
// Email
// ---------------------------------------------------------------------------

/**
 * POST /api/email/send
 * Adds an email job. If `delay` (ms) is provided, the job is delayed.
 */
router.post("/email/send", async (req: Request, res: Response) => {
  const { to, subject, body, userId, delay } = req.body;
  if (!to || !subject) {
    return res.status(400).json({ error: "to and subject are required" });
  }

  const job = await emailQueue.add(
    "send-email",
    { to, subject, body: body ?? "", userId },
    { delay: delay ? Number(delay) : undefined }
  );

  logger.info(`Queued email job`, { jobId: job.id, to, delay });
  return res.json({ jobId: job.id, queue: "email", delay: delay ?? 0 });
});

/**
 * POST /api/email/batch
 * Enqueue multiple emails at once — demonstrates bulk queuing.
 */
router.post("/email/batch", async (req: Request, res: Response) => {
  const { emails } = req.body as { emails: Array<{ to: string; subject: string; body?: string }> };
  if (!Array.isArray(emails) || emails.length === 0) {
    return res.status(400).json({ error: "emails array required" });
  }

  const jobs = await emailQueue.addBulk(
    emails.map((e) => ({ name: "send-email", data: e }))
  );

  return res.json({ queued: jobs.length, jobIds: jobs.map((j) => j.id) });
});

// ---------------------------------------------------------------------------
// Image Processing
// ---------------------------------------------------------------------------

/**
 * POST /api/image/upload
 * Simulates a file upload that triggers background processing.
 */
router.post("/image/upload", async (req: Request, res: Response) => {
  const {
    fileName = "photo.jpg",
    fileSizeBytes = 2_000_000,
    operations = ["resize", "compress", "thumbnail"],
    uploadedBy = "user-anonymous",
  } = req.body;

  const fileId = `file-${Date.now()}`;

  const job = await imageQueue.add("process-image", {
    fileId,
    fileName,
    fileSizeBytes,
    operations,
    uploadedBy,
  });

  logger.info(`Queued image job`, { jobId: job.id, fileId, operations });
  return res.json({ jobId: job.id, fileId, queue: "image-processing" });
});

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

/**
 * POST /api/notification/send
 */
router.post("/notification/send", async (req: Request, res: Response) => {
  const {
    userId,
    title,
    message,
    channel = "push",
  } = req.body;

  if (!userId || !title) {
    return res.status(400).json({ error: "userId and title are required" });
  }

  const job = await notificationQueue.add("send-notification", {
    userId,
    title,
    message: message ?? "",
    channel,
  });

  return res.json({ jobId: job.id, queue: "notification" });
});

/**
 * POST /api/notification/blast
 * Flood test — queues N notifications to demonstrate rate limiting.
 */
router.post("/notification/blast", async (req: Request, res: Response) => {
  const { count = 50 } = req.body;
  const jobs = await notificationQueue.addBulk(
    Array.from({ length: Number(count) }, (_, i) => ({
      name: "send-notification",
      data: {
        userId: `user-${i}`,
        title: "Blast notification",
        message: `Message ${i}`,
        channel: "in-app" as const,
      },
    }))
  );
  return res.json({ queued: jobs.length });
});

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------

/**
 * POST /api/report/generate
 * On-demand report — also supports delayed scheduling.
 */
router.post("/report/generate", async (req: Request, res: Response) => {
  const {
    reportType = "daily-summary",
    targetEmail,
    delay,
    dateRange,
  } = req.body;

  if (!targetEmail) {
    return res.status(400).json({ error: "targetEmail is required" });
  }

  const job = await reportQueue.add(
    reportType,
    { reportType, targetEmail, dateRange },
    { delay: delay ? Number(delay) : undefined }
  );

  return res.json({ jobId: job.id, queue: "report", delay: delay ?? 0 });
});

// ---------------------------------------------------------------------------
// Job Status
// ---------------------------------------------------------------------------

/**
 * GET /api/jobs/:queue/:jobId
 * Returns live status of any job.
 */
router.get("/jobs/:queue/:jobId", async (req: Request, res: Response) => {
  const queueMap: Record<string, typeof emailQueue> = {
    email: emailQueue,
    "image-processing": imageQueue,
    notification: notificationQueue,
    report: reportQueue,
    "dead-letter": deadLetterQueue,
  };

  const q = queueMap[req.params.queue];
  if (!q) return res.status(404).json({ error: "Unknown queue" });

  const job = await q.getJob(req.params.jobId);
  if (!job) return res.status(404).json({ error: "Job not found" });

  const state = await job.getState();

  return res.json({
    id: job.id,
    name: job.name,
    state,
    progress: job.progress,
    attemptsMade: job.attemptsMade,
    data: job.data,
    returnvalue: job.returnvalue,
    failedReason: job.failedReason,
    createdAt: new Date(job.timestamp).toISOString(),
    processedAt: job.processedOn ? new Date(job.processedOn).toISOString() : null,
    finishedAt: job.finishedOn ? new Date(job.finishedOn).toISOString() : null,
  });
});

// ---------------------------------------------------------------------------
// Queue Stats
// ---------------------------------------------------------------------------

/**
 * GET /api/stats
 * Returns counts for all queue states.
 */
router.get("/stats", async (_req: Request, res: Response) => {
  const queues = { emailQueue, imageQueue, notificationQueue, reportQueue, deadLetterQueue };

  const stats = await Promise.all(
    Object.entries(queues).map(async ([name, q]) => {
      const [waiting, active, completed, failed, delayed] = await Promise.all([
        q.getWaitingCount(),
        q.getActiveCount(),
        q.getCompletedCount(),
        q.getFailedCount(),
        q.getDelayedCount(),
      ]);
      return { queue: name, waiting, active, completed, failed, delayed };
    })
  );

  return res.json(stats);
});

// ---------------------------------------------------------------------------
// Dead-Letter Queue management
// ---------------------------------------------------------------------------

/**
 * GET /api/dlq
 * List all dead-letter jobs.
 */
router.get("/dlq", async (_req: Request, res: Response) => {
  const jobs = await deadLetterQueue.getFailed(0, 50);
  const waiting = await deadLetterQueue.getWaiting(0, 50);
  const all = [...jobs, ...waiting];
  return res.json(all.map((j) => ({ id: j.id, data: j.data, failedReason: j.failedReason })));
});

/**
 * POST /api/dlq/:jobId/retry
 * Re-enqueue a dead-letter job back to its original queue.
 */
router.post("/dlq/:jobId/retry", async (req: Request, res: Response) => {
  const job = await deadLetterQueue.getJob(req.params.jobId);
  if (!job) return res.status(404).json({ error: "DLQ job not found" });

  const { originalQueue, data } = job.data as { originalQueue: string; data: unknown };
  const queueMap: Record<string, typeof emailQueue> = {
    email: emailQueue,
    "image-processing": imageQueue,
  };

  const targetQueue = queueMap[originalQueue];
  if (!targetQueue) return res.status(400).json({ error: `Cannot re-queue to ${originalQueue}` });

  const newJob = await targetQueue.add("retry-from-dlq", data as object);
  await job.remove();

  return res.json({ message: "Re-queued from DLQ", newJobId: newJob.id });
});

export default router;
