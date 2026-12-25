export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { schedulePracticeSweep } = await import("./instrumentation-node");
    schedulePracticeSweep();
  }
}
