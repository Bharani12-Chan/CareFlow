import "dotenv/config";

import express from "express";
import mongoose from "mongoose";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { z } from "zod";

import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { dirname, resolve } from "node:path";
import { existsSync } from "node:fs";

import routes from "./routes.js";

import {
  User,
  Session,
  Doctor,
  Token,
  Notification,
  QueueEvent,
  Knowledge,
  Feedback,
  Settings,
  Audit,
  WriteLock,
} from "./models.js";

import {
  errorHandler,
  hashPassword,
  verifyPassword,
  passwordSchema,
} from "./middleware.js";

import {
  transaction,
  writeAudit,
} from "./services.js";

import {
  initializeSocket,
  closeSocket,
} from "./socket.js";


/* =========================
   SERVER CONFIGURATION
========================= */

const app = express();

const PORT = Number(process.env.PORT || 5000);

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const clientPath = resolve(
  __dirname,
  "../client/dist"
);

app.disable("x-powered-by");

app.set(
  "trust proxy",
  Number(process.env.TRUST_PROXY || 0)
);

app.use(
  helmet({
    crossOriginEmbedderPolicy: false,

    strictTransportSecurity:
      process.env.NODE_ENV === "production"
        ? undefined
        : false,
  })
);

app.use(
  express.json({
    limit: "32kb",
  })
);


/* =========================
   API SECURITY
========================= */

app.use("/api", (req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

app.use(
  "/api",
  rateLimit({
    windowMs: 60 * 1000,

    limit: 150,

    standardHeaders: true,

    legacyHeaders: false,

    message: {
      message:
        "Too many requests. Please wait and try again.",
    },
  })
);


/* =========================
   API ROUTES
========================= */

app.use("/api", routes);


/* =========================
   HEALTH CHECK
========================= */

app.get("/health", (req, res) => {
  const connected =
    mongoose.connection.readyState === 1;

  res.status(connected ? 200 : 503).json({
    status: connected ? "ok" : "unavailable",
  });
});


/* =========================
   SINGLE PORT REACT SERVING
========================= */

if (existsSync(resolve(clientPath, "index.html"))) {
  app.use(express.static(clientPath));

  app.get(/.*/, (req, res) => {
    res.sendFile(
      resolve(clientPath, "index.html")
    );
  });

} else {

  app.get("/", (req, res) => {
    res.send(
      "CareFlow API running. Open the React frontend development server."
    );
  });

}

app.use(errorHandler);


/* =========================
   DATABASE INITIALIZATION
========================= */

async function initializeDatabase() {

  const models = [
    User,
    Session,
    Doctor,
    Token,
    Notification,
    QueueEvent,
    Knowledge,
    Feedback,
    Settings,
    Audit,
    WriteLock,
  ];

  for (const Model of models) {
    await Model.init();
  }

  await WriteLock.updateOne(
    {
      _id: "global",
    },

    {
      $setOnInsert: {
        revision: 0,
      },
    },

    {
      upsert: true,
    }
  );

  await Settings.updateOne(
    {
      _id: "hospital",
    },

    {
      $setOnInsert: {
        name: "CareFlow Hospital",
        address: "Update hospital address",
        contact: "Contact hospital reception",
        hours: "Update consultation hours",
        announcement: "",
      },
    },

    {
      upsert: true,
    }
  );

}


/* =========================
   VALIDATE ADMIN CONFIG
========================= */

function getAdminConfig() {

  const schema = z.object({

    name: z
      .string()
      .trim()
      .min(1)
      .max(150),

    email: z
      .string()
      .trim()
      .email()
      .transform(
        (value) => value.toLowerCase()
      ),

    password: passwordSchema,

  });

  const result = schema.safeParse({

    name:
      process.env.ADMIN_NAME ||
      "Hospital Administrator",

    email:
      process.env.ADMIN_EMAIL || "",

    password:
      process.env.ADMIN_PASSWORD || "",

  });

  if (!result.success) {

    throw new Error(
      "Provide a valid ADMIN_EMAIL and strong ADMIN_PASSWORD in .env."
    );

  }

  return result.data;

}


/* =========================
   AUTOMATIC ADMIN SETUP
========================= */

async function initializeAdmin() {

  const resetExisting =
    process.env.ADMIN_RESET_EXISTING === "true";

  const result = await transaction(
    async (session) => {

      /*
        Use the native collection here.

        This preserves the original MongoDB
        ObjectId instead of casting it to String.
      */

      const admins = await User.collection
        .find(
          {
            role: "admin",
          },

          {
            session,
          }
        )
        .toArray();


      /* ADMIN ALREADY EXISTS */

      if (admins.length && !resetExisting) {

        return (
          "Administrator already exists. Credentials unchanged."
        );

      }


      /* PREVENT MULTIPLE ADMIN RESET */

      if (admins.length > 1) {

        throw new Error(
          "Multiple administrators exist. Automatic reset is not permitted."
        );

      }


      /* READ ENV CREDENTIALS */

      const config = getAdminConfig();

      const oldAdmin = admins[0];


      /* CHECK EMAIL AVAILABILITY */

      const emailOwner =
        await User.collection.findOne(

          {
            email: config.email,
          },

          {
            session,
          }

        );

      if (
        emailOwner &&
        (
          !oldAdmin ||
          String(emailOwner._id) !==
            String(oldAdmin._id)
        )
      ) {

        throw new Error(
          "ADMIN_EMAIL is already assigned to another account."
        );

      }


      /* =========================
         CREATE FIRST ADMIN
      ========================= */

      if (!oldAdmin) {

        const passwordHash =
          await hashPassword(
            config.password
          );

        const [newAdmin] = await User.create(

          [
            {
              _id: randomUUID(),

              name: config.name,

              email: config.email,

              passwordHash,

              role: "admin",

              active: true,
            },
          ],

          {
            session,
          }

        );

        await writeAudit(
          "Initial administrator created",
          newAdmin,
          session
        );

        return (
          "Administrator Created Successfully"
        );

      }


      /* =========================
         MIGRATE LEGACY OBJECT ID
      ========================= */

      if (typeof oldAdmin._id !== "string") {

        /*
          MongoDB cannot modify an existing _id.

          Create the new UUID-based administrator
          and remove the old administrator within
          the same database transaction.

          The configured email must be different
          from the legacy email for this migration.
        */

        if (
          String(oldAdmin.email).toLowerCase() ===
          config.email
        ) {

          throw new Error(
            "Legacy administrator migration requires a different ADMIN_EMAIL."
          );

        }

        const passwordHash =
          await hashPassword(
            config.password
          );

        const newAdminId = randomUUID();


        /* CREATE UPDATED ADMIN ACCOUNT */

        const [newAdmin] = await User.create(

          [
            {
              _id: newAdminId,

              name: config.name,

              email: config.email,

              passwordHash,

              role: "admin",

              active: true,

              createdAt:
                oldAdmin.createdAt ||
                new Date(),
            },
          ],

          {
            session,
          }

        );


        /* REMOVE OLD LOGIN SESSIONS */

        await Session.collection.deleteMany(

          {
            userId: {
              $in: [
                oldAdmin._id,
                String(oldAdmin._id),
              ],
            },
          },

          {
            session,
          }

        );


        /* PRESERVE ADMIN NOTIFICATIONS */

        await Notification.collection.updateMany(

          {
            userId: {
              $in: [
                oldAdmin._id,
                String(oldAdmin._id),
              ],
            },
          },

          {
            $set: {
              userId: newAdminId,
            },
          },

          {
            session,
          }

        );


        /* REMOVE LEGACY ADMIN DOCUMENT */

        const removed =
          await User.collection.deleteOne(

            {
              _id: oldAdmin._id,
              role: "admin",
            },

            {
              session,
            }

          );

        if (removed.deletedCount !== 1) {

          throw new Error(
            "Legacy administrator migration failed."
          );

        }


        /* RECORD MIGRATION HISTORY */

        await writeAudit(

          "Legacy administrator migrated from ObjectId " +
            String(oldAdmin._id),

          newAdmin,

          session

        );

        return (
          "Legacy Administrator Migrated Successfully"
        );

      }


      /* =========================
         EXISTING UUID ADMIN RESET
      ========================= */

      const sameEmail =
        oldAdmin.email === config.email;

      const sameName =
        oldAdmin.name === config.name;

      const samePassword =
        typeof oldAdmin.passwordHash === "string"
          ? await verifyPassword(
              config.password,
              oldAdmin.passwordHash
            )
          : false;

      if (
        sameEmail &&
        samePassword &&
        sameName &&
        oldAdmin.active === true
      ) {

        return (
          "Administrator credentials already configured."
        );

      }

      const passwordHash =
        await hashPassword(
          config.password
        );


      /* UPDATE EXISTING ADMIN */

      const updated =
        await User.collection.updateOne(

          {
            _id: oldAdmin._id,
            role: "admin",
          },

          {
            $set: {

              name: config.name,

              email: config.email,

              passwordHash,

              role: "admin",

              active: true,

              updatedAt: new Date(),

            },

            $unset: {
              password: "",
            },

          },

          {
            session,
          }

        );

      if (updated.matchedCount !== 1) {

        throw new Error(
          "Administrator account could not be updated."
        );

      }


      /* DELETE PREVIOUS SESSIONS */

      await Session.collection.deleteMany(

        {
          userId: oldAdmin._id,
        },

        {
          session,
        }

      );


      /* AUDIT RECORD */

      await writeAudit(

        "Administrator credentials reset",

        {
          _id: oldAdmin._id,
          name: config.name,
        },

        session

      );

      return (
        "Administrator Credentials Updated Successfully"
      );

    }
  );

  console.log(result);

}


/* =========================
   CREATE HTTP SERVER
========================= */

const httpServer = createServer(app);


/* =========================
   START APPLICATION
========================= */

async function startServer() {

  try {

    if (!process.env.MONGODB_URI) {

      throw new Error(
        "MONGODB_URI is missing from .env."
      );

    }

    if (!process.env.APP_ORIGIN) {

      throw new Error(
        "APP_ORIGIN is missing from .env."
      );

    }


    /* CONNECT MONGODB */

    await mongoose.connect(

      process.env.MONGODB_URI,

      {
        serverSelectionTimeoutMS: 15000,
      }

    );

    console.log(
      "MongoDB Connected Successfully"
    );


    /* TRANSACTION SUPPORT */

    const hello =
      await mongoose.connection.db
        .admin()
        .command({
          hello: 1,
        });

    if (
      !hello.setName &&
      hello.msg !== "isdbgrid"
    ) {

      throw new Error(
        "MongoDB Atlas or replica set is required."
      );

    }


    /* INITIALIZE DATABASE */

    await initializeDatabase();


    /* CREATE OR MIGRATE ADMIN */

    await initializeAdmin();


    /* ENABLE SOCKET.IO */

    initializeSocket(httpServer);


    /* START SERVER */

    httpServer.listen(PORT, () => {

      console.log(
        "--------------------------------"
      );

      console.log(
        "      CAREFLOW HOSPITAL"
      );

      console.log(
        "--------------------------------"
      );

      console.log(
        `Server: http://localhost:${PORT}`
      );

      console.log(
        "Database: MongoDB"
      );

      console.log(
        "Administrator: Configured"
      );

      console.log(
        "Real-time updates: Socket.IO"
      );

      console.log(

        "Chat mode:",

        process.env.GEMINI_API_KEY &&
        process.env.GEMINI_MODEL

          ? "Gemini + Hospital Knowledge Base"

          : "Hospital Knowledge Base"

      );

      console.log(
        "--------------------------------"
      );

    });

  } catch (error) {

    console.error(
      "Server startup failed:",
      error.name
    );

    const safeMessages = [

      "MONGODB_URI is missing from .env.",

      "APP_ORIGIN is missing from .env.",

      "MongoDB Atlas or replica set is required.",

      "Provide a valid ADMIN_EMAIL and strong ADMIN_PASSWORD in .env.",

      "Multiple administrators exist. Automatic reset is not permitted.",

      "ADMIN_EMAIL is already assigned to another account.",

      "Legacy administrator migration requires a different ADMIN_EMAIL.",

      "Legacy administrator migration failed.",

      "Administrator account could not be updated.",

    ];

    if (
      safeMessages.includes(error.message)
    ) {

      console.error(error.message);

    }

    await mongoose.disconnect();

    process.exit(1);

  }

}


/* =========================
   GRACEFUL SHUTDOWN
========================= */

let shuttingDown = false;

async function shutdown() {

  if (shuttingDown) return;

  shuttingDown = true;

  console.log(
    "Shutting down CareFlow..."
  );

  await closeSocket();

  if (httpServer.listening) {

    await new Promise(
      (resolve) =>
        httpServer.close(resolve)
    );

  }

  await mongoose.disconnect();

  process.exit(0);

}

process.on("SIGINT", shutdown);

process.on("SIGTERM", shutdown);

startServer();