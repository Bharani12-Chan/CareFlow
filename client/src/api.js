import axios from "axios";
import { io } from "socket.io-client";

export const LIVE = true;

const http = axios.create({
  baseURL: "/api",
  withCredentials: true,
  timeout: 20000,

  headers: {
    "Content-Type": "application/json",
  },
});

export const today = (date = new Date()) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);

export const activeStatuses = [
  "waiting",
  "called",
  "consulting",
  "skipped",
];

export const transitions = {
  waiting: ["called", "skipped", "cancelled", "rescheduled"],
  called: ["consulting", "skipped", "cancelled"],
  consulting: ["completed"],
  skipped: ["waiting", "cancelled", "rescheduled"],
  completed: [],
  cancelled: [],
  rescheduled: [],
};

export const healthCategories = [
  "Not specified",
  "General health",
  "Heart-related concern",
  "Child health",
  "Bone / joint concern",
  "Skin concern",
  "Other",
];


/* =========================
   QUEUE INFORMATION
========================= */

export function queueInfo(tokens, token, doctors = []) {
  if (token.queue) return token.queue;

  const lane = tokens.filter(
    (item) =>
      item.doctorId === token.doctorId &&
      item.date === token.date
  );

  const current = lane.find((item) =>
    ["called", "consulting"].includes(item.status)
  );

  const waiting = lane
    .filter((item) => item.status === "waiting")
    .sort((a, b) => a.sequence - b.sequence);

  const ahead = Math.max(
    0,
    waiting.findIndex((item) => item.id === token.id)
  );

  const doctor = doctors.find(
    (item) => item.id === token.doctorId
  );

  const estimateAvailable =
    token.status === "waiting" &&
    token.date === today() &&
    doctor?.available !== false;

  return {
    ahead: token.status === "waiting" ? ahead : 0,

    position:
      token.status === "waiting"
        ? ahead + 1
        : null,

    wait: estimateAvailable
      ? (ahead + (current ? 1 : 0)) *
        (doctor?.duration || 12)
      : null,

    serving: current?.number || "—",
  };
}


/* =========================
   API ENDPOINTS
========================= */

const endpoints = {
  snapshot: ["get", "/snapshot"],

  login: ["post", "/auth/login"],

  register: ["post", "/auth/register"],

  logout: ["post", "/auth/logout"],

  book: ["post", "/tokens"],

  adminBook: ["post", "/admin/tokens"],

  status: ["patch", "/admin/tokens/status"],

  cancel: ["patch", "/tokens/cancel"],

  profile: ["patch", "/patients/me"],

  createPatient: ["post", "/admin/patients"],

  updatePatient: ["patch", "/admin/patients"],

  removePatient: ["delete", "/admin/patients"],

  saveDoctor: ["put", "/admin/doctors"],

  saveKnowledge: ["put", "/admin/knowledge"],

  deleteKnowledge: ["delete", "/admin/knowledge"],

  saveSettings: ["put", "/admin/settings"],

  broadcast: ["post", "/admin/notifications"],

  readNotifications: ["patch", "/notifications/read"],

  feedback: ["post", "/feedback"],

  chat: ["post", "/chat"],
};


/* =========================
   EXPRESS API COMMUNICATION
========================= */

export const api = {
  async call(action, body = {}) {
    const endpoint = endpoints[action];

    if (!endpoint) {
      throw new Error("Unknown API operation.");
    }

    const [method, url] = endpoint;

    try {
      const response = await http.request({
        method,
        url,

        data: method === "get"
          ? undefined
          : body,
      });

      return response.data;
    } catch (error) {
      const message =
        error.response?.data?.message ||
        "Unable to connect to the CareFlow server.";

      throw new Error(message);
    }
  },


  /* =========================
     SOCKET.IO CONNECTION
  ========================= */

  subscribe(onChange, onConnection) {
    const socket = io({
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      autoConnect: false,
    });

    socket.on("connect", () => {
      onConnection?.(true);
      onChange();
    });

    socket.on("snapshot:changed", onChange);

    socket.on("disconnect", () => {
      onConnection?.(false);
    });

    socket.on("connect_error", () => {
      onConnection?.(false);
    });

    socket.connect();

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  },
};