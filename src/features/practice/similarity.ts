import { execFile } from "node:child_process";
import { z } from "zod";

const similarities = z
  .array(z.array(z.number().min(-1).max(1)).length(3))
  .min(1)
  .max(3);
let active = 0;

// The local demo permits two short CPU jobs per process. Never pass answers on the command line.
export async function comparePrompts(
  answer: string,
  prompts: string[],
  signal: AbortSignal,
) {
  if (active >= 2 || signal.aborted || process.env.NODE_ENV === "production")
    return null;
  active++;
  try {
    const output = await new Promise<string>((resolve, reject) => {
      const child = execFile(
        process.platform === "win32" ? "python" : "python3",
        ["-I", "-B", "scripts/practice-similarity.py"],
        {
          signal,
          timeout: 3200,
          windowsHide: true,
          maxBuffer: 4096,
          encoding: "utf8",
          env: {
            NODE_ENV: process.env.NODE_ENV,
            PATH: process.env.PATH,
            SystemRoot: process.env.SystemRoot,
            TEMP: process.env.TEMP,
            TMP: process.env.TMP,
          },
        },
        (err, stdout) => (err ? reject(err) : resolve(stdout)),
      );
      child.stdin?.on("error", reject);
      child.stdin?.end(JSON.stringify({ answer, prompts }));
    });
    return similarities.parse(JSON.parse(output));
  } catch {
    return null;
  } finally {
    active--;
  }
}
