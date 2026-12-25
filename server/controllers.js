import { z } from "zod";
import { randomBytes } from "node:crypto";

import {
  User,
  Session,
  Doctor,
  Token,
  Knowledge,
  Notification,
  Feedback,
  Settings,
  TOKEN_STATUSES,
  ACTIVE_STATUSES,
  VISIT_CATEGORIES,
  HEALTH_CATEGORIES,
} from "./models.js";

import {
  AppError,
  validate,
  passwordSchema,
  hashPassword,
  verifyPassword,
  verifyInvite,
  createSession,
  revokeSession,
  clearSessionCookie,
} from "./middleware.js";

import {
  transaction,
  getSnapshot,
  writeAudit,
  createToken,
  changeToken,
  rescheduleToken,
  notify,
  answerChat,
} from "./services.js";

import { publishChanges } from "./socket.js";


/* =========================
   INPUT VALIDATION
========================= */

const identifier = z.string().uuid();

const text = (maximum = 150) =>
  z.string().trim().min(1).max(maximum);

const ageSchema = z
  .union([
    z.number(),
    z.string().regex(/^\d{1,3}$/),
  ])
  .transform(Number)
  .pipe(z.number().int().min(0).max(120));

const emailSchema = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((value) => value.toLowerCase());

const profileSchema = z.object({
  name: text(),
  age: ageSchema,
  city: text(100),
  phone: z.string().trim().max(25).optional().default(""),
});

const registrationSchema = z
  .object({
    name: text(),
    email: emailSchema,
    password: passwordSchema,
    role: z.enum(["patient", "admin"]).default("patient"),
    invite: z.string().max(200).optional(),
    age: ageSchema.optional(),
    city: z.string().trim().max(100).optional()
      .or(z.literal("")),
    phone: z.string().trim().max(25).optional(),
  })
  .superRefine((value, context) => {
    if (value.role === "patient") {
      if (value.age === undefined || !value.city) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Patient age and city are required.",
        });
      }
    }
  });

const loginSchema = z.object({
  email: emailSchema,

  password: z
    .string()
    .min(1)
    .refine(
      (value) => Buffer.byteLength(value, "utf8") <= 72
    ),
});

const bookingSchema = z.object({
  doctorId: identifier,

  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),

  category: z.enum(VISIT_CATEGORIES),

  healthCategory: z
    .enum(HEALTH_CATEGORIES)
    .default("Not specified"),
});

const doctorSchema = z.object({
  id: identifier.optional(),
  name: text(),
  department: text(100),
  qualification: text(150),
  room: text(30),
  hours: text(100),
  duration: z.number().int().min(1).max(180),
  available: z.boolean(),
});

const knowledgeSchema = z.object({
  id: identifier.optional(),
  question: text(300),
  answer: text(2000),
  keywords: text(400),
});

const statusSchema = z.object({
  id: identifier,
  status: z.enum(TOKEN_STATUSES),
  date: z.string().optional(),
});

const idSchema = z.object({
  id: identifier,
});


/* =========================
   COMMON RESPONSE
========================= */

async function sendSnapshot(req, res, user = req.user) {
  res.json(await getSnapshot(user));
}

async function queueAudience(token) {
  return Token.distinct("userId", {
    doctorId: token.doctorId,
    date: token.date,
  });
}

export async function snapshot(req, res) {
  await sendSnapshot(req, res);
}


/* =========================
   AUTHENTICATION
========================= */

export async function register(req, res) {
  // The React admin form sends an empty age field.
  // Remove it before registration validation.
  const input = { ...req.body };

  if (input.age === "") delete input.age;

  const form = validate(registrationSchema, input);

  if (form.role === "admin" && !verifyInvite(form.invite)) {
    throw new AppError("Invalid administrator invitation.", 403);
  }

  const passwordHash = await hashPassword(form.password);

  const user = await transaction(async (session) => {
    if (form.role === "admin") {
      const existingAdmin = await User.exists({
        role: "admin",
      }).session(session);

      if (existingAdmin) {
        throw new AppError(
          "Initial administrator is already registered.",
          403
        );
      }
    }

    const [created] = await User.create(
      [
        {
          name: form.name,
          email: form.email,
          passwordHash,
          role: form.role,
          age: form.age,
          city: form.city,
          phone: form.phone,
          active: true,
        },
      ],
      { session }
    );

    await writeAudit(
      "Registered " + form.role + " account",
      created,
      session
    );

    return created;
  });

  await createSession(req, res, user._id);

  publishChanges();

  await sendSnapshot(req, res, user);
}

export async function login(req, res) {
  const form = validate(loginSchema, req.body);

  const user = await User.findOne({
    email: form.email,
    active: true,
  }).select("+passwordHash");

  if (
    !user ||
    !(await verifyPassword(form.password, user.passwordHash))
  ) {
    throw new AppError("Incorrect email or password.", 401);
  }

  await createSession(req, res, user._id);

  await sendSnapshot(req, res, user);
}

export async function logout(req, res) {
  await revokeSession(req);

  clearSessionCookie(res);

  await sendSnapshot(req, res, null);
}


/* =========================
   PATIENT PROFILE
========================= */

export async function updateProfile(req, res) {
  const form = validate(profileSchema, req.body);

  await transaction(async (session) => {
    await User.updateOne(
      {
        _id: req.user._id,
        role: "patient",
        active: true,
      },
      { $set: form },
      { session, runValidators: true }
    );

    await writeAudit(
      "Updated patient profile",
      req.user,
      session
    );
  }, req.user);

  publishChanges({
    patientIds: [req.user._id],
  });

  await sendSnapshot(req, res);
}


/* =========================
   ADMIN PATIENT CRUD
========================= */

export async function createPatient(req, res) {
  const form = validate(
    profileSchema.extend({
      email: emailSchema,
      password: passwordSchema,
    }),
    req.body
  );

  const passwordHash = await hashPassword(form.password);

  await transaction(async (session) => {
    const { password, ...patient } = form;

    const [created] = await User.create(
      [
        {
          ...patient,
          passwordHash,
          role: "patient",
          active: true,
        },
      ],
      { session }
    );

    await writeAudit(
      "Created patient " + created._id,
      req.user,
      session
    );
  }, req.user);

  publishChanges();

  await sendSnapshot(req, res);
}

export async function updatePatient(req, res) {
  const form = validate(
    profileSchema.extend({ id: identifier }),
    req.body
  );

  const { id, ...changes } = form;

  await transaction(async (session) => {
    const result = await User.updateOne(
      {
        _id: id,
        role: "patient",
        active: true,
      },
      { $set: changes },
      { session, runValidators: true }
    );

    if (!result.matchedCount) {
      throw new AppError("Patient not found.", 404);
    }

    await writeAudit(
      "Updated patient " + id,
      req.user,
      session
    );
  }, req.user);

  publishChanges({ patientIds: [id] });

  await sendSnapshot(req, res);
}

export async function removePatient(req, res) {
  const { id } = validate(idSchema, req.body);

  const affected = await transaction(async (session) => {
    const user = await User.findOne({
      _id: id,
      role: "patient",
      active: true,
    }).session(session);

    if (!user) {
      throw new AppError("Patient not found.", 404);
    }

    const consultation = await Token.exists({
      userId: id,
      status: { $in: ["called", "consulting"] },
    }).session(session);

    if (consultation) {
      throw new AppError(
        "Complete the active consultation first.",
        409
      );
    }

    const waitingTokens = await Token.find({
      userId: id,
      status: { $in: ["waiting", "skipped"] },
    }).session(session);

    const affectedIds = new Set([id]);

    for (const token of waitingTokens) {
      await changeToken(
        token._id,
        "cancelled",
        session,
        req.user
      );

      const lanePatients = await Token.distinct(
        "userId",
        {
          doctorId: token.doctorId,
          date: token.date,
        }
      ).session(session);

      lanePatients.forEach((person) => affectedIds.add(person));
    }

    user.active = false;

    await user.save({ session });

    await Session.deleteMany(
      { userId: id },
      { session }
    );

    await writeAudit(
      "Deactivated patient " + id,
      req.user,
      session
    );

    return [...affectedIds];
  }, req.user);

  publishChanges({ patientIds: affected });

  await sendSnapshot(req, res);
}


/* =========================
   DOCTOR MANAGEMENT
========================= */

export async function saveDoctor(req, res) {
  const form = validate(doctorSchema, req.body);

  await transaction(async (session) => {
    const { id, ...changes } = form;

    if (id) {
      const doctor = await Doctor.findById(id).session(session);

      if (!doctor) {
        throw new AppError("Doctor not found.", 404);
      }

      const availabilityChanged =
        doctor.available !== changes.available;

      if (doctor.department !== changes.department) {
        const active = await Token.exists({
          doctorId: id,
          status: { $in: ACTIVE_STATUSES },
        }).session(session);

        if (active) {
          throw new AppError(
            "Finish current queues before changing the department.",
            409
          );
        }
      }

      Object.assign(doctor, changes);

      await doctor.save({ session });

      if (availabilityChanged) {
        const patients = await Token.distinct(
          "userId",
          {
            doctorId: id,
            status: { $in: ACTIVE_STATUSES },
          }
        ).session(session);

        for (const userId of patients) {
          await notify(
            userId,
            doctor.name +
              (doctor.available
                ? " is available."
                : " is temporarily unavailable."),
            session
          );
        }
      }
    } else {
      await Doctor.create(
        [
          {
            ...changes,
            prefix:
              "D" + randomBytes(3)
                .toString("hex")
                .toUpperCase(),
          },
        ],
        { session }
      );
    }

    await writeAudit(
      "Saved doctor information",
      req.user,
      session
    );
  }, req.user);

  publishChanges({ publicChanged: true });

  await sendSnapshot(req, res);
}


/* =========================
   PATIENT TOKEN BOOKING
========================= */

export async function bookToken(req, res) {
  const form = validate(bookingSchema, req.body);

  const token = await transaction(
    (session) =>
      createToken(
        req.user._id,
        form,
        session,
        req.user
      ),
    req.user
  );

  publishChanges({
    patientIds: await queueAudience(token),
  });

  await sendSnapshot(req, res);
}

export async function adminBookToken(req, res) {
  const form = validate(
    bookingSchema.extend({
      userId: identifier,
    }),
    req.body
  );

  const token = await transaction(
    (session) =>
      createToken(
        form.userId,
        form,
        session,
        req.user
      ),
    req.user
  );

  publishChanges({
    patientIds: await queueAudience(token),
  });

  await sendSnapshot(req, res);
}


/* =========================
   CHANGE QUEUE STATUS
========================= */

export async function updateStatus(req, res) {
  const form = validate(statusSchema, req.body);

  const token = await transaction(async (session) => {
    if (form.status === "rescheduled") {
      return rescheduleToken(
        form.id,
        form.date,
        session,
        req.user
      );
    }

    return changeToken(
      form.id,
      form.status,
      session,
      req.user
    );
  }, req.user);

  const oldAudience = await queueAudience(token);

  const newAudience =
    form.status === "rescheduled"
      ? await Token.distinct("userId", {
          doctorId: token.doctorId,
          date: form.date,
        })
      : [];

  publishChanges({
    patientIds: [...oldAudience, ...newAudience],
  });

  await sendSnapshot(req, res);
}

export async function cancelToken(req, res) {
  const { id } = validate(idSchema, req.body);

  const token = await transaction(async (session) => {
    const own = await Token.findOne({
      _id: id,
      userId: req.user._id,
      status: { $in: ["waiting", "skipped"] },
    }).session(session);

    if (!own) {
      throw new AppError(
        "This token cannot be cancelled.",
        409
      );
    }

    return changeToken(
      id,
      "cancelled",
      session,
      req.user
    );
  }, req.user);

  publishChanges({
    patientIds: await queueAudience(token),
  });

  await sendSnapshot(req, res);
}


/* =========================
   AI KNOWLEDGE BASE
========================= */

export async function saveKnowledge(req, res) {
  const form = validate(knowledgeSchema, req.body);

  await transaction(async (session) => {
    const { id, ...changes } = form;

    if (id) {
      const result = await Knowledge.updateOne(
        { _id: id },
        { $set: changes },
        { session, runValidators: true }
      );

      if (!result.matchedCount) {
        throw new AppError("Knowledge entry not found.", 404);
      }
    } else {
      await Knowledge.create([changes], { session });
    }

    await writeAudit(
      "Updated hospital AI knowledge base",
      req.user,
      session
    );
  }, req.user);

  publishChanges();

  await sendSnapshot(req, res);
}

export async function deleteKnowledge(req, res) {
  const { id } = validate(idSchema, req.body);

  await transaction(async (session) => {
    const result = await Knowledge.deleteOne(
      { _id: id },
      { session }
    );

    if (!result.deletedCount) {
      throw new AppError("Knowledge entry not found.", 404);
    }

    await writeAudit(
      "Removed knowledge entry",
      req.user,
      session
    );
  }, req.user);

  publishChanges();

  await sendSnapshot(req, res);
}


/* =========================
   NOTIFICATIONS
========================= */

export async function broadcastNotification(req, res) {
  const form = validate(
    z.object({
      message: text(500),
    }),
    req.body
  );

  await transaction(async (session) => {
    const patients = await User.find({
      role: "patient",
      active: true,
    })
      .select("_id")
      .session(session)
      .lean();

    if (patients.length) {
      await Notification.insertMany(
        patients.map((patient) => ({
          userId: patient._id,
          message: form.message,
          at: new Date(),
        })),
        { session }
      );
    }

    await writeAudit(
      "Sent hospital-wide notification",
      req.user,
      session
    );
  }, req.user);

  publishChanges({ allPatients: true });

  await sendSnapshot(req, res);
}

export async function readNotifications(req, res) {
  await Notification.updateMany(
    {
      userId: req.user._id,
      read: false,
    },
    { $set: { read: true } }
  );

  publishChanges({
    admin: false,
    patientIds: [req.user._id],
  });

  await sendSnapshot(req, res);
}


/* =========================
   PATIENT FEEDBACK
========================= */

export async function submitFeedback(req, res) {
  const form = validate(
    z.object({
      rating: z.number().int().min(1).max(5),
      comment: text(500),
    }),
    req.body
  );

  await transaction(async (session) => {
    await Feedback.create(
      [
        {
          userId: req.user._id,
          rating: form.rating,
          comment: form.comment,
        },
      ],
      { session }
    );
  }, req.user);

  publishChanges();

  await sendSnapshot(req, res);
}


/* =========================
   HOSPITAL SETTINGS
========================= */

export async function saveSettings(req, res) {
  const form = validate(
    z.object({
      name: text(150),
      address: text(300),
      hours: text(150),
      contact: text(150),
      announcement: z.string().trim().max(500),
    }),
    req.body
  );

  await transaction(async (session) => {
    await Settings.updateOne(
      { _id: "hospital" },
      { $set: form },
      { session, runValidators: true }
    );

    await writeAudit(
      "Updated hospital information",
      req.user,
      session
    );
  }, req.user);

  publishChanges({ publicChanged: true });

  await sendSnapshot(req, res);
}



/* =========================
   CONVERSATIONAL CHATBOT API V4
========================= */

export async function chatbot(req, res) {
  const form = validate(
    z.object({
      message: text(500),

      language: z
        .enum(["en", "ta", "hi"])
        .default("en"),

      history: z
        .array(
          z.object({
            role: z.enum(["user", "model"]),

            text: z
              .string()
              .trim()
              .min(1)
              .max(2000),
          })
        )
        .max(6)
        .optional()
        .default([]),
    }),

    req.body
  );

  const response = await answerChat(
    form.message,
    form.language,
    req.user,
    form.history
  );

  res.json(response);
}


