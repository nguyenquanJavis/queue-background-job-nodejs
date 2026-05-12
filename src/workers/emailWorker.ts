import { Job } from "bullmq";
import { EmailJobData } from "../jobs/types";
import { logger } from "../utils/logger";
import { sleep, mayFail } from "../utils/simulate";
import { deadLetterQueue } from "../config/queues";

export async function processEmailJob(job: Job<EmailJobData>): Promise<void> {
  const { to, subject, body, userId } = job.data;

  logger.info(`[EMAIL] attempt #${job.attemptsMade + 1} — sending to ${to}`, {
    jobId: job.id,
    subject,
  });

  await sleep(800); // Simulate SMTP latency

  // Simulate random transient failures to demo retry
  mayFail(0.4);

  // Simulate permanent failure for specific test address
  if (to === "fail@example.com") {
    throw new Error("Invalid email address — permanent failure");
  }

  logger.info(`[EMAIL] sent successfully to ${to}`, {
    jobId: job.id,
    userId,
  });

  // Return result stored in job record
  return job.updateProgress(100);
}

// Called when a job exhausts all retries — move to dead-letter queue
export async function onEmailFailed(
  job: Job<EmailJobData> | undefined,
  err: Error
): Promise<void> {
  if (!job) return;

  logger.error(`[EMAIL] permanently failed after ${job.attemptsMade} attempts`, {
    jobId: job.id,
    to: job.data.to,
    err: err.message,
  });

  // Idempotency check: don't add duplicate to DLQ
  const dlqJobId = `email-${job.id}`;
  const existingDLQ = await deadLetterQueue.getJob(dlqJobId);
  if (!existingDLQ) {
    await deadLetterQueue.add(
      "failed-email",
      { originalQueue: "email", originalJobId: job.id, data: job.data, error: err.message },
      { jobId: dlqJobId }
    );
  }
}
