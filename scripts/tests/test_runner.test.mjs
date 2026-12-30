import { test } from "node:test";
import assert from "node:assert/strict";
import { runSuites } from "../run-suites.mjs";

test("runs every suite and reports nonzero exits and startup errors", async () => {
  const calls = [];
  const quiet = { log() {}, error() {} };
  const failures = await runSuites([
    { name: "first", run: async () => { calls.push("first"); return 1; } },
    { name: "second", run: async () => { calls.push("second"); throw new Error("cannot start"); } },
    { name: "third", run: async () => { calls.push("third"); return 0; } },
  ], quiet);
  assert.deepEqual(calls, ["first", "second", "third"]);
  assert.deepEqual(failures, ["first", "second"]);
});

test("reports no failures when all suites pass", async () => {
  assert.deepEqual(await runSuites([{ name: "passing", run: async () => 0 }], { log() {}, error() {} }), []);
});
