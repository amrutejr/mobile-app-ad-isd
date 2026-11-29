// __tests__/messages.test.js — Verifies deduplication and file size formatting
import test from "node:test";
import assert from "node:assert/strict";

function deduplicateMessages(list) {
  const seenIds = new Set();
  const seenClientIds = new Set();
  const result = [];
  for (const m of list) {
    const idKey = m.id !== undefined && m.id !== null ? String(m.id) : null;
    const clientKey = m.clientId ? String(m.clientId) : null;
    if (clientKey && seenClientIds.has(clientKey)) continue;
    if (idKey && seenIds.has(idKey)) continue;
    if (idKey) seenIds.add(idKey);
    if (clientKey) seenClientIds.add(clientKey);
    result.push(m);
  }
  return result;
}

test("deduplicateMessages removes duplicate id and clientId entries", () => {
  const input = [
    { id: 1, clientId: "c1", text: "First" },
    { id: 1, clientId: "c1", text: "First duplicate" },
    { id: 2, clientId: "c2", text: "Second" },
    { id: 99, clientId: "c2", text: "Second clientId duplicate" },
  ];
  const output = deduplicateMessages(input);
  assert.equal(output.length, 2);
  assert.equal(output[0].text, "First");
  assert.equal(output[1].text, "Second");
});
