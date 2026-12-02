import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  budget,
  canStartRun,
  halt,
  isLimitText,
  isQuotaLimit,
  noteQuotaFailure,
  pool,
  remainingMs,
  reportHalt,
  RETRY_LIMIT,
  withRetry,
} from "../evals/run.mjs";

const SESSION_CAP_TEXT = "You've hit your 5-hour limit · resets 12:20am (Australia/Sydney) · out of usage credits";
const CODEX_CAP_TEXT = "You've hit your usage limit. Upgrade to Plus";
const API_CAP_TEXT = 'API Error: 400 {"type":"error","error":{"type":"usage_limit_reached"}}';
const BURST_TEXT = "API Error: 429 rate_limit_error, please retry";
const BURST_WAIT_TEXT = "API Error: 429 rate_limit_error, retry-after: 3600";
const PAST_DEADLINE = -1;
const NO_DEADLINE = Infinity;
const INITIAL_MINUTES = budget.minutes;
const HALT_EXIT = 1;
const OK_EXIT = 0;
const LONG_PAD = 1000;
const ONE_MINUTE_MS = 60_000;

const instantWait = async () => {};

function resetLimits() {
  halt.reason = "";
  budget.minutes = INITIAL_MINUTES;
  budget.deadline = NO_DEADLINE;
}

beforeEach(resetLimits);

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
    }, instantWait),
  );
  assert.equal(calls, 1);
});

test("a usage cap in a result event is never retried", async () => {
  let calls = 0;
  await assert.rejects(
    withRetry(async () => {
      calls += 1;
      return { limit: SESSION_CAP_TEXT };
    }, instantWait),
  );
  assert.equal(calls, 1);
});

test("a burst limit is retried and a later success is returned", async () => {
  let calls = 0;
  const waits = [];
  const reply = await withRetry(
    async () => {
      calls += 1;
      return calls === 1 ? { limit: BURST_TEXT } : { result: "ok" };
    },
    async (ms) => {
      waits.push(ms);
    },
  );
  assert.equal(calls, 2);
  assert.equal(reply.result, "ok");
  assert.equal(waits.length, 1);
});

test("a burst limit stops after RETRY_LIMIT attempts", async () => {
  let calls = 0;
  await assert.rejects(
    withRetry(async () => {
      calls += 1;
      return { limit: BURST_TEXT };
    }, instantWait),
  );
  assert.equal(calls, RETRY_LIMIT);
});

test("a usage cap early in a long result still halts the run", async () => {
  const longText = `${SESSION_CAP_TEXT}${"x".repeat(LONG_PAD)}`;
  const failure = await withRetry(async () => ({ limit: longText }), instantWait).catch((error) => error);
  noteQuotaFailure(failure);
  assert.notEqual(halt.reason, "");
});

test("a codex-style failure with the cap only in the message halts the run", () => {
  noteQuotaFailure(new Error(`codex exited with 1: ${CODEX_CAP_TEXT}`));
  assert.notEqual(halt.reason, "");
});

test("a claude-style failure with the cap only in stderr or limit halts the run", () => {
  noteQuotaFailure(Object.assign(new Error("claude exited with 1"), { stderr: SESSION_CAP_TEXT }));
  assert.notEqual(halt.reason, "");
  resetLimits();
  noteQuotaFailure(Object.assign(new Error("claude exited with 1"), { limit: SESSION_CAP_TEXT }));
  assert.notEqual(halt.reason, "");
});

test("an ordinary failure does not halt the run", () => {
  noteQuotaFailure(new Error("claude exited with 1: prompt too long"));
  assert.equal(halt.reason, "");
});

test("the run stops after the first run that reports a usage cap", async () => {
  const rows = await pool(
    [1, 2, 3, 4],
    async (job) => {
      if (job === 2) halt.reason = "usage cap reached";
      return { job };
    },
    1,
  );
  assert.deepEqual(rows.map((row) => row.job), [1, 2]);
});

test("no run starts once the time limit has passed", async () => {
  budget.minutes = 1;
  budget.deadline = PAST_DEADLINE;
  let started = 0;
  const rows = await pool([1, 2, 3], async () => {
    started += 1;
    return {};
  }, 1);
  assert.equal(started, 0);
  assert.equal(rows.length, 0);
  assert.equal(halt.reason, "time limit of 1 minutes reached");
});

test("a run before the time limit can start", () => {
  budget.deadline = Date.now() + ONE_MINUTE_MS;
  assert.equal(canStartRun(), true);
});

test("a retry that would wait past the time limit is not made", async () => {
  budget.minutes = 1;
  budget.deadline = Date.now() + 1000;
  let calls = 0;
  await assert.rejects(
    withRetry(async () => {
      calls += 1;
      throw Object.assign(new Error("claude exited with 1"), { limit: BURST_WAIT_TEXT });
    }, instantWait),
  );
  assert.equal(calls, 1);
  assert.equal(halt.reason, "time limit of 1 minutes reached");
});

test("remainingMs is zero once the deadline has passed and positive before it", () => {
  budget.deadline = Date.now() - 1;
  assert.equal(remainingMs(), 0);
  budget.deadline = Date.now() + ONE_MINUTE_MS;
  assert.ok(remainingMs() > 0);
});

test("reportHalt returns the halt status only when the run stopped", () => {
  assert.equal(reportHalt(0), OK_EXIT);
  halt.reason = "usage cap reached";
  assert.equal(reportHalt(2), HALT_EXIT);
});
