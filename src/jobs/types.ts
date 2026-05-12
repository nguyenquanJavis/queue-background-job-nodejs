export interface EmailJobData {
  to: string;
  subject: string;
  body: string;
  userId?: string;
}

export interface ImageJobData {
  fileId: string;
  fileName: string;
  fileSizeBytes: number;
  operations: Array<"resize" | "compress" | "watermark" | "thumbnail">;
  uploadedBy: string;
}

export interface NotificationJobData {
  userId: string;
  title: string;
  message: string;
  channel: "push" | "sms" | "in-app";
}

export interface ReportJobData {
  reportType: "daily-summary" | "weekly-stats" | "user-activity";
  targetEmail: string;
  dateRange?: { from: string; to: string };
}
