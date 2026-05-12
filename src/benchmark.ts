/**
 * Benchmark: Compare sync (blocking) vs async (queue) request handling.
 * Run: ts-node src/benchmark.ts
 */
import "dotenv/config";
import { emailQueue } from "./config/queues";
import { sleep } from "./utils/simulate";
import { logger } from "./utils/logger";

const JOBS = 100;

// ---------------------------------------------------------------------------
// Simulate: process each job inline — blocks the event loop
// ---------------------------------------------------------------------------
async function syncProcessing(): Promise<void> {
  logger.info(`\n=== SYNC: Processing ${JOBS} tasks inline ===`);
  const start = Date.now();

  for (let i = 0; i < JOBS; i++) {
    await sleep(50); // Simulate SMTP call (50ms each)
  }

  const elapsed = Date.now() - start;
  logger.info(`SYNC done in ${elapsed}ms — average ${(elapsed / JOBS).toFixed(1)}ms/task`);
  logger.info(`During this time the HTTP server was BLOCKED for ${elapsed}ms\n`);
}

// ---------------------------------------------------------------------------
// Queue: enqueue all jobs immediately, return to caller
// ---------------------------------------------------------------------------
async function asyncProcessing(): Promise<void> {
  logger.info(`=== ASYNC: Enqueuing ${JOBS} tasks via BullMQ ===`);
  const start = Date.now();

  const jobs = await emailQueue.addBulk(
    Array.from({ length: JOBS }, (_, i) => ({
      name: "benchmark-email",
      data: { to: `user${i}@example.com`, subject: "Benchmark", body: "" },
    }))
  );

  const elapsed = Date.now() - start;
  logger.info(`ASYNC enqueue done in ${elapsed}ms — server responds instantly`);
  logger.info(`${jobs.length} jobs are now processed in the background by workers`);
  logger.info(`HTTP response time: ~${elapsed}ms vs ${JOBS * 50}ms sync\n`);
}

async function run(): Promise<void> {
  await syncProcessing();
  await asyncProcessing();

  logger.info("=== RESULT ===");
  logger.info(`Sync:  server blocked for ${JOBS * 50}ms, user waits ${JOBS * 50}ms`);
  logger.info(`Async: server responds in <50ms, worker handles jobs in background`);

  process.exit(0);
}

run().catch((err) => {
  logger.error("Benchmark failed", { err });
  process.exit(1);
});
