import { Server } from "socket.io";

import {
  allowedOrigin,
  userFromCookie,
} from "./middleware.js";

let io = null;

export function initializeSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin(origin, callback) {
        callback(
          null,
          !origin || allowedOrigin(origin)
        );
      },

      credentials: true,
    },

    allowRequest(req, callback) {
      const origin = req.headers.origin;

      callback(
        null,
        !origin || allowedOrigin(origin)
      );
    },
  });

  io.use(async (socket, next) => {
    try {
      const user = await userFromCookie(
        socket.handshake.headers.cookie
      );

      socket.data.user = user
        ? {
            id: user._id,
            role: user.role,
          }
        : null;

      next();
    } catch {
      next(new Error("Socket authentication failed."));
    }
  });

  io.on("connection", (socket) => {
    const user = socket.data.user;

    socket.join("public");

    if (user) {
      socket.join("user:" + user.id);

      if (user.role === "admin") {
        socket.join("admins");
      }

      if (user.role === "patient") {
        socket.join("patients");
      }
    }
  });

  return io;
}

export function publishChanges({
  admin = true,
  publicChanged = false,
  allPatients = false,
  patientIds = [],
} = {}) {
  if (!io) return;

  const rooms = [];

  if (admin) rooms.push("admins");

  if (publicChanged) rooms.push("public");

  if (allPatients) rooms.push("patients");

  patientIds.forEach((id) => {
    rooms.push("user:" + id);
  });

  const uniqueRooms = [...new Set(rooms)];

  if (uniqueRooms.length) {
    io.to(uniqueRooms).emit("snapshot:changed");
  }
}

export function closeSocket() {
  return new Promise((resolve) => {
    if (!io) return resolve();

    io.close(() => resolve());
  });
}