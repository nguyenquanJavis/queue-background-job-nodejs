// Simulate processing time and random failures for demo purposes

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function mayFail(rate = 0.3): void {
  const enabled = process.env.SIMULATE_FAILURES === "true";
  const failureRate = Number(process.env.FAILURE_RATE) || rate;
  if (enabled && Math.random() < failureRate) {
    throw new Error("Simulated random failure — will be retried");
  }
}
