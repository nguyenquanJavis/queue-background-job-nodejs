import { Job } from "bullmq";
import { ImageJobData } from "../jobs/types";
import { logger } from "../utils/logger";
import { sleep, mayFail } from "../utils/simulate";

export async function processImageJob(job: Job<ImageJobData>): Promise<object> {
  const { fileId, fileName, fileSizeBytes, operations, uploadedBy } = job.data;

  logger.info(`[IMAGE] starting processing for ${fileName}`, {
    jobId: job.id,
    fileId,
    operations,
    uploadedBy,
  });

  const results: Record<string, string> = {};

  for (let i = 0; i < operations.length; i++) {
    const op = operations[i];
    const progressPct = Math.round(((i + 1) / operations.length) * 100);

    await job.updateProgress(progressPct);
    await sleep(500 + Math.random() * 500); // Simulate heavy work

    mayFail(0.2);

    results[op] = `s3://processed/${fileId}/${op}.jpg`;
    logger.info(`[IMAGE] ✓ ${op} done (${progressPct}%)`, { jobId: job.id });
  }

  logger.info(`[IMAGE] all operations complete for ${fileName}`, {
    jobId: job.id,
    fileSizeBytes,
    results,
  });

  return results;
}
