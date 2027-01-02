import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const scanner = resolve("scripts/gitleaks.mjs");
test("secret scan ignores a git-ignored .env and detects an untracked secret", async () => {
  const dir = await mkdtemp(join(tmpdir(), "accountable-scan-test-"));
  try {
    const git = spawnSync("git", ["init", "--quiet"], { cwd: dir });
    assert.equal(git.status, 0, git.stderr?.toString());
    await writeFile(join(dir, ".gitignore"), ".env\n");
    const fixture = `token = ${"gh" + "p_"}${"J53Q8RHKCP4XN6F2L3TZ6M9PWQ49CY7FB8KD"}\n`;
    await writeFile(join(dir, ".env"), fixture);
    const scan = () => spawnSync(process.execPath, [scanner], { cwd: dir, encoding: "utf8" });
    const ignored = scan();
    assert.equal(ignored.status, 0, ignored.stderr);
    await writeFile(join(dir, "untracked.txt"), fixture);
    const detected = scan();
    assert.equal(detected.status, 1, detected.stderr);
    assert.match(detected.stdout, /untracked\.txt/);
    assert.ok(!detected.stdout.includes(fixture));
  } finally {
    await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
});

