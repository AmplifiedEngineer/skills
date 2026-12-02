import { test } from "node:test";
import assert from "node:assert/strict";
import { budget, canStartRun, halt, isLimitText, isQuotaLimit, pool, withRetry } from "../evals/run.mjs";

const BURST_WAIT_TEXT = "API Error: 429 rate_limit_error, retry-after: 3600";
const PAST_DEADLINE = -1;
const NO_DEADLINE = Infinity;

function resetLimits() {
  halt.reason = "";
  budget.deadline = NO_DEADLINE;
}

const SESSION_CAP_TEXT = "You've hit your 5-hour limit · resets 12:20am (Australia/Sydney) · out of usage credits";
const CODEX_CAP_TEXT = "You've hit your usage limit. Upgrade to Plus";
const API_CAP_TEXT = 'API Error: 400 {"type":"error","error":{"type":"usage_limit_reached"}}';
const BURST_TEXT = "API Error: 429 rate_limit_error, please retry";

test("a usage cap is recognised as a quota, not a burst", () => {
  for (const text of [SESSION_CAP_TEXT, CODEX_CAP_TEXT, API_CAP_TEXT]) {
    assert.equal(isQuotaLimit(text), true, text);
    assert.equal(isLimitText(text), true, text);
  }
});

test("a burst limit is retryable and is not a quota", () => {
  assert.equal(isQuotaLimit(BURST_TEXT), false);
  assert.equal(isLimitText(BURST_TEXT), true);
});

test("ordinary failures are neither", () => {
  assert.equal(isLimitText("claude exited with 1: prompt too long"), false);
  assert.equal(isQuotaLimit(""), false);
});

test("a usage cap is never retried", async () => {
  let calls = 0;
  await assert.rejects(
    withRetry(async () => {
      calls += 1;
      throw Object.assign(new Error("claude exited with 1"), { limit: SESSION_CAP_TEXT });
    }),
  );
  assert.equal(calls, 1);
});

test("a usage cap in a result event is never retried", async () => {
  let calls = 0;
  await assert.rejects(
    withRetry(async () => {
      calls += 1;
      return { limit: SESSION_CAP_TEXT };
    }),
  );
  assert.equal(calls, 1);
});

test("the run stops after the first run that reports a usage cap", async () => {
  resetLimits();
  const rows = await pool(
    [1, 2, 3, 4],
    async (job) => {
      if (job === 2) halt.reason = "usage cap reached";
      return { job };
    },
    1,
  );
  resetLimits();
  assert.deepEqual(rows.map((row) => row.job), [1, 2]);
});

test("no run starts once the time limit has passed", async () => {
  resetLimits();
  budget.minutes = 1;
  budget.deadline = PAST_DEADLINE;
  let started = 0;
  const rows = await pool([1, 2, 3], async () => {
    started += 1;
    return {};
  }, 1);
  const reason = halt.reason;
  resetLimits();
  assert.equal(started, 0);
  assert.equal(rows.length, 0);
  assert.equal(reason, "time limit of 1 minutes reached");
});

test("a run before the time limit can start", () => {
  resetLimits();
  budget.deadline = Date.now() + 60_000;
  assert.equal(canStartRun(), true);
  resetLimits();
});

test("a retry that would wait past the time limit is not made", async () => {
  resetLimits();
  budget.minutes = 1;
  budget.deadline = Date.now() + 1000;
  let calls = 0;
  await assert.rejects(
    withRetry(async () => {
      calls += 1;
      throw Object.assign(new Error("claude exited with 1"), { limit: BURST_WAIT_TEXT });
    }),
  );
  const reason = halt.reason;
  resetLimits();
  assert.equal(calls, 1);
  assert.equal(reason, "time limit of 1 minutes reached");
});
