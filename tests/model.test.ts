import { expect, it } from "vitest";
import { applyResult, emptyModel, isQuotaStale, quotaDisplay } from "../src/model";
import inbox from "./fixtures/inbox.sample.json";
import quota from "./fixtures/quota.sample.json";

const first = applyResult(emptyModel().inbox, { ok: true, value: inbox }, 100);
const failed = applyResult(first, { ok: false, error: { kind: "timeout", message: "Hết giờ" } }, 200);

it("retains last success on failure", () => {
  expect(failed.value).toHaveLength(3);
  expect(failed.fetchedAt).toBe(100);
  expect(failed.error?.kind).toBe("timeout");
});

it("clears error after recovery", () => {
  const recovered = applyResult(failed, { ok: true, value: inbox }, 300);
  expect(recovered.error).toBeNull();
  expect(recovered.fetchedAt).toBe(300);
});

it("distinguishes empty from unavailable", () => {
  expect(emptyModel().inbox.value).toBeNull();
  expect(applyResult(first, { ok: true, value: [] }, 200).value).toEqual([]);
});

it("marks stale quota", () => {
  expect(quota[0].observed_age_s).toBe(518265);
  expect(isQuotaStale(quota[0])).toBe(true);
  expect(quota[3]).toMatchObject({ provider: "agy-3p@wsl", observed_age_s: 539, stale: false });
  expect(isQuotaStale(quota[3])).toBe(false);
  expect(isQuotaStale({ ...quota[3], observed_age_s: 3600 })).toBe(true);
  expect(isQuotaStale({ ...quota[3], stale: true })).toBe(true);
});

it("quota display uses left_percent", () => {
  expect(quota[1]).toMatchObject({
    provider: "agy-3p", window_minutes: 10080, used_percent: 100, left_percent: 100, reset_passed: true,
  });
  expect(quotaDisplay(quota[1])).toEqual({ percent: 100, label: "còn", resetPassed: true });
});
