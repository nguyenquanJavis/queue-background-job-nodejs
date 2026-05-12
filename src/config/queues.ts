import { Queue, QueueOptions } from "bullmq";
import { redisConnection } from "./redis";

const defaultQueueOptions: QueueOptions = {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 2000, // 2s, 4s, 8s
    },
    removeOnComplete: { count: 100 },
    removeOnFail: { count: 200 },
  },
};

// Queue for sending emails
export const emailQueue = new Queue("email", defaultQueueOptions);

// Queue for heavy image/video processing
export const imageQueue = new Queue("image-processing", {
  ...defaultQueueOptions,
  defaultJobOptions: {
    ...defaultQueueOptions.defaultJobOptions,
    attempts: 5,
    delay: 0,
  },
});

// Queue for push/web notifications
export const notificationQueue = new Queue("notification", {
  ...defaultQueueOptions,
  defaultJobOptions: {
    ...defaultQueueOptions.defaultJobOptions,
    attempts: 2,
    // Rate-limited via worker concurrency
  },
});

// Queue for scheduled reports (cron)
export const reportQueue = new Queue("report", defaultQueueOptions);

// Dead-letter queue — jobs are moved here manually after exhausting retries
export const deadLetterQueue = new Queue("dead-letter", {
  connection: redisConnection,
  defaultJobOptions: {
    removeOnComplete: false,
    removeOnFail: false,
  },
});

export const allQueues = [
  emailQueue,
  imageQueue,
  notificationQueue,
  reportQueue,
  deadLetterQueue,
];
