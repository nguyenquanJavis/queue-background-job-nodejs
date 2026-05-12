import { Job } from "bullmq";
import { NotificationJobData } from "../jobs/types";
import { logger } from "../utils/logger";
import { sleep, mayFail } from "../utils/simulate";

export async function processNotificationJob(
  job: Job<NotificationJobData>
): Promise<void> {
  const { userId, title, message, channel } = job.data;

  logger.info(`[NOTIFY] sending ${channel} to user ${userId}`, {
    jobId: job.id,
    title,
  });

  // Different latencies per channel
  const latency: Record<string, number> = {
    push: 300,
    sms: 1500,
    "in-app": 100,
  };

  await sleep(latency[channel] ?? 500);
  mayFail(0.15);

  logger.info(`[NOTIFY] ${channel} delivered to ${userId}: "${title}"`, {
    jobId: job.id,
  });
}
