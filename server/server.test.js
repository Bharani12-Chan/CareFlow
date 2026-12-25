import test from "node:test";
import assert from "node:assert/strict";

import {
  queueInfo,
  today,
  validDate,
  TRANSITIONS,
} from "./services.js";

import {
  hashPassword,
  verifyPassword,
  passwordSchema,
} from "./middleware.js";

test("Correctly calculates a patient's queue position", () => {
  const doctor = {
    available: true,
    duration: 12,
  };

  const tokens = [
    {
      _id: "t1",
      number: "GM-001",
      sequence: 1,
      date: today(),
      status: "consulting",
    },

    {
      _id: "t2",
      number: "GM-002",
      sequence: 2,
      date: today(),
      status: "waiting",
    },

    {
      _id: "t3",
      number: "GM-003",
      sequence: 3,
      date: today(),
      status: "waiting",
    },
  ];

  const firstPatient = queueInfo(
    tokens,
    tokens[1],
    doctor
  );

  const secondPatient = queueInfo(
    tokens,
    tokens[2],
    doctor
  );

  assert.equal(firstPatient.position, 1);
  assert.equal(firstPatient.ahead, 0);
  assert.equal(firstPatient.wait, 12);
  assert.equal(firstPatient.serving, "GM-001");

  assert.equal(secondPatient.position, 2);
  assert.equal(secondPatient.ahead, 1);
  assert.equal(secondPatient.wait, 24);
});

test("Consultation wait is unknown when doctor is unavailable", () => {
  const token = {
    _id: "t1",
    date: today(),
    status: "waiting",
    sequence: 1,
  };

  const result = queueInfo(
    [token],
    token,
    {
      available: false,
      duration: 12,
    }
  );

  assert.equal(result.wait, null);
});

test("Valid token status transitions", () => {
  assert.ok(TRANSITIONS.waiting.includes("called"));

  assert.ok(TRANSITIONS.called.includes("consulting"));

  assert.ok(TRANSITIONS.consulting.includes("completed"));

  assert.ok(!TRANSITIONS.waiting.includes("completed"));

  assert.equal(TRANSITIONS.completed.length, 0);
});

test("Rejects invalid and previous consultation dates", () => {
  assert.equal(validDate(today()), true);
  assert.equal(validDate("2026-02-30"), false);
  assert.equal(validDate("2000-01-01"), false);
  assert.equal(validDate("invalid"), false);
});

test("Password hashing and verification", async () => {
  const password = "CareFlowStrong123!";

  const hash = await hashPassword(password);

  assert.notEqual(hash, password);

  assert.equal(
    await verifyPassword(password, hash),
    true
  );

  assert.equal(
    await verifyPassword("WrongPassword123", hash),
    false
  );
});

test("Rejects short passwords", () => {
  assert.equal(
    passwordSchema.safeParse("1234").success,
    false
  );
});