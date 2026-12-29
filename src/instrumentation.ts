export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { scheduleRetentionSweeps } = await import("./instrumentation-node");
    scheduleRetentionSweeps();
  }
}
