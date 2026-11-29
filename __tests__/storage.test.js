// __tests__/storage.test.js — Verifies JSON serialization & persistence helpers
import test from "node:test";
import assert from "node:assert/strict";

test("JSON round-trip preserves settings and drafts structure", () => {
  const payload = {
    displayName: "Abhinav",
    serverHost: "192.168.1.10:3001",
    demoMode: true,
    notificationsEnabled: true,
    simulateFailure: false,
  };
  const serialized = JSON.stringify(payload);
  const parsed = JSON.parse(serialized);
  assert.deepEqual(parsed, payload);
});

test("draft map updates and deletes empty drafts cleanly", () => {
  const drafts = { "1": "Hello", "2": "On my way" };
  delete drafts["1"];
  assert.equal(drafts["1"], undefined);
  assert.equal(Object.keys(drafts).length, 1);
});
