import mongoose from "mongoose";
import { randomUUID } from "node:crypto";

const { Schema } = mongoose;

const uuid = () => randomUUID();

function schema(fields) {
  return new Schema(
    {
      _id: {
        type: String,
        default: uuid,
      },
      ...fields,
    },
    {
      timestamps: true,
      versionKey: false,
      id: false,
    }
  );
}

export const TOKEN_STATUSES = [
  "waiting",
  "called",
  "consulting",
  "completed",
  "skipped",
  "cancelled",
  "rescheduled",
];

export const ACTIVE_STATUSES = [
  "waiting",
  "called",
  "consulting",
  "skipped",
];

export const HEALTH_CATEGORIES = [
  "Not specified",
  "General health",
  "Heart-related concern",
  "Child health",
  "Bone / joint concern",
  "Skin concern",
  "Other",
];

export const VISIT_CATEGORIES = [
  "General consultation",
  "Follow-up",
  "Routine check-up",
  "Other",
];


/* =========================
   USERS
========================= */

const userSchema = schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },

  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },

  passwordHash: {
    type: String,
    required: true,
    select: false,
  },

  role: {
    type: String,
    enum: ["admin", "patient"],
    default: "patient",
  },

  age: {
    type: Number,
    min: 0,
    max: 120,
  },

  city: String,

  phone: String,

  active: {
    type: Boolean,
    default: true,
  },
});


/* =========================
   AUTHENTICATION SESSIONS
========================= */

const sessionSchema = schema({
  userId: {
    type: String,
    required: true,
    index: true,
  },

  tokenHash: {
    type: String,
    required: true,
    unique: true,
  },

  expiresAt: {
    type: Date,
    required: true,
  },
});

sessionSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 }
);


/* =========================
   DOCTORS
========================= */

const doctorSchema = schema({
  name: {
    type: String,
    required: true,
  },

  department: {
    type: String,
    required: true,
  },

  qualification: String,

  room: String,

  hours: String,

  duration: {
    type: Number,
    min: 1,
    max: 180,
    default: 12,
  },

  prefix: {
    type: String,
    required: true,
    unique: true,
  },

  available: {
    type: Boolean,
    default: true,
  },
});


/* =========================
   CONSULTATION TOKENS
========================= */

const tokenSchema = schema({
  userId: {
    type: String,
    required: true,
    index: true,
  },

  doctorId: {
    type: String,
    required: true,
    index: true,
  },

  number: {
    type: String,
    required: true,
  },

  sequence: {
    type: Number,
    required: true,
  },

  date: {
    type: String,
    required: true,
  },

  status: {
    type: String,
    enum: TOKEN_STATUSES,
    default: "waiting",
  },

  category: {
    type: String,
    enum: VISIT_CATEGORIES,
    required: true,
  },

  healthCategory: {
    type: String,
    enum: HEALTH_CATEGORIES,
    default: "Not specified",
  },

  ageAtVisit: Number,

  cityAtVisit: String,

  departmentAtVisit: String,

  calledAt: Date,

  startedAt: Date,

  completedAt: Date,
});

tokenSchema.index(
  { doctorId: 1, date: 1, number: 1 },
  { unique: true }
);

tokenSchema.index({
  doctorId: 1,
  date: 1,
  status: 1,
  sequence: 1,
});

tokenSchema.index({
  userId: 1,
  date: 1,
});


/* =========================
   QUEUE EVENT HISTORY
========================= */

const queueEventSchema = schema({
  tokenId: {
    type: String,
    required: true,
  },

  doctorId: {
    type: String,
    required: true,
  },

  status: {
    type: String,
    enum: TOKEN_STATUSES,
    required: true,
  },

  at: {
    type: Date,
    default: Date.now,
    index: true,
  },
});


/* =========================
   NOTIFICATIONS
========================= */

const notificationSchema = schema({
  userId: {
    type: String,
    required: true,
    index: true,
  },

  message: {
    type: String,
    required: true,
  },

  at: {
    type: Date,
    default: Date.now,
  },

  read: {
    type: Boolean,
    default: false,
  },
});


/* =========================
   AI KNOWLEDGE BASE
========================= */

const knowledgeSchema = schema({
  question: {
    type: String,
    required: true,
  },

  answer: {
    type: String,
    required: true,
  },

  keywords: {
    type: String,
    required: true,
  },
});


/* =========================
   PATIENT FEEDBACK
========================= */

const feedbackSchema = schema({
  userId: {
    type: String,
    required: true,
  },

  rating: {
    type: Number,
    min: 1,
    max: 5,
    required: true,
  },

  comment: {
    type: String,
    required: true,
    maxlength: 500,
  },

  at: {
    type: Date,
    default: Date.now,
  },
});


/* =========================
   HOSPITAL SETTINGS
========================= */

const settingsSchema = schema({
  name: {
    type: String,
    default: "CareFlow Hospital",
  },

  address: {
    type: String,
    default: "Update hospital address",
  },

  hours: {
    type: String,
    default: "Update consultation timings",
  },

  contact: {
    type: String,
    default: "Contact hospital reception",
  },

  announcement: {
    type: String,
    default: "",
  },
});


/* =========================
   ADMIN AUDIT LOGS
========================= */

const auditSchema = schema({
  actor: {
    type: String,
    required: true,
  },

  actorId: String,

  action: {
    type: String,
    required: true,
  },

  at: {
    type: Date,
    default: Date.now,
    index: true,
  },
});


/* =========================
   TRANSACTION LOCK
========================= */

const lockSchema = schema({
  revision: {
    type: Number,
    default: 0,
  },
});


/* =========================
   EXPORT MODELS
========================= */

export const User = mongoose.model("User", userSchema);

export const Session = mongoose.model("Session", sessionSchema);

export const Doctor = mongoose.model("Doctor", doctorSchema);

export const Token = mongoose.model("Token", tokenSchema);

export const QueueEvent = mongoose.model(
  "QueueEvent",
  queueEventSchema
);

export const Notification = mongoose.model(
  "Notification",
  notificationSchema
);

export const Knowledge = mongoose.model(
  "Knowledge",
  knowledgeSchema
);

export const Feedback = mongoose.model("Feedback", feedbackSchema);

export const Settings = mongoose.model("Settings", settingsSchema);

export const Audit = mongoose.model("Audit", auditSchema);

export const WriteLock = mongoose.model("WriteLock", lockSchema);