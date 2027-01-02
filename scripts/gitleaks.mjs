import { spawn, execFileSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";

const source = process.cwd();
const destination = await mkdtemp(join(tmpdir(), "accountable-gitleaks-"));
try {
  const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "-z"], { cwd: source, maxBuffer: 32 * 1024 * 1024 }).toString("utf8").split("\0").filter(Boolean);
  for (const file of new Set(files)) {
    const target = resolve(destination, file);
    if (!target.startsWith(destination + sep)) throw new Error(`Invalid repository path: ${file}`);
    await mkdir(dirname(target), { recursive: true });
    try {
      await copyFile(join(source, file), target);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      // Tracked files deleted in the working tree have no current content to scan.
    }
  }
  const child = spawn("gitleaks", ["dir", "--redact", "--no-banner", "--no-color", "--report-format", "json", "--report-path", "-", destination], { stdio: "inherit" });
  const status = await new Promise((resolveStatus, reject) => {
    child.on("error", reject);
    child.on("exit", code => resolveStatus(code ?? 1));
  });
  if (status !== 0) process.exitCode = status;
} finally {
  await rm(destination, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
