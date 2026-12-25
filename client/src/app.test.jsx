import test from "node:test";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

const {
  LIVE,
  today,
  activeStatuses,
  transitions,
  queueInfo,
} = await import(
  pathToFileURL(process.cwd() + "/src/api.js").href
);

test("Frontend uses the live backend", () => {
  assert.equal(LIVE, true);
});

test("Calculates independent queues for different doctors", () => {
  const tokens = [
    {
      id: "1",
      number: "GM-001",
      doctorId: "d1",
      date: today(),
      sequence: 1,
      status: "consulting",
    },

    {
      id: "2",
      number: "GM-002",
      doctorId: "d1",
      date: today(),
      sequence: 2,
      status: "waiting",
    },

    {
      id: "3",
      number: "CA-001",
      doctorId: "d2",
      date: today(),
      sequence: 1,
      status: "waiting",
    },
  ];

  const firstQueue = queueInfo(tokens, tokens[1]);

  const secondQueue = queueInfo(tokens, tokens[2]);

  assert.equal(firstQueue.position, 1);
  assert.equal(firstQueue.serving, "GM-001");
  assert.equal(firstQueue.wait, 12);

  assert.equal(secondQueue.position, 1);
  assert.equal(secondQueue.wait, 0);
});

test("Uses the server-calculated patient queue", () => {
  const token = {
    id: "my-token",
    status: "waiting",

    queue: {
      ahead: 4,
      position: 5,
      serving: "GM-001",
      wait: 50,
    },
  };

  assert.deepEqual(
    queueInfo([], token),
    token.queue
  );
});

test("Completed tokens are no longer active", () => {
  assert.ok(!activeStatuses.includes("completed"));

  assert.equal(transitions.completed.length, 0);
});