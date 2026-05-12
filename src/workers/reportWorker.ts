import { Job } from "bullmq";
import { ReportJobData } from "../jobs/types";
import { logger } from "../utils/logger";
import { sleep } from "../utils/simulate";

export async function processReportJob(job: Job<ReportJobData>): Promise<object> {
  const { reportType, targetEmail, dateRange } = job.data;

  logger.info(`[REPORT] generating ${reportType} for ${targetEmail}`, {
    jobId: job.id,
    dateRange,
  });

  // Simulate heavy aggregation query
  await sleep(2000 + Math.random() * 1000);

  const reportData = {
    reportType,
    generatedAt: new Date().toISOString(),
    rows: Math.floor(Math.random() * 5000) + 100,
    sentTo: targetEmail,
    downloadUrl: `s3://reports/${reportType}-${Date.now()}.csv`,
  };

  logger.info(`[REPORT] generated and sent to ${targetEmail}`, {
    jobId: job.id,
    rows: reportData.rows,
    url: reportData.downloadUrl,
  });

  return reportData;
}
