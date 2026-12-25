
import React, {
  useState,
  useRef,
  useEffect,
} from "react";

import {
  Link,
  NavLink,
  useNavigate,
} from "react-router-dom";

import {
  Activity,
  ArrowRight,
  Menu,
  X,
  Sun,
  Moon,
  Languages,
  Bell,
  MessageCircle,
  Send,
  LayoutDashboard,
  Ticket,
  CalendarDays,
  History,
  UserRound,
  Users,
  Stethoscope,
  ChartColumn,
  BookOpen,
  Settings,
  ClipboardList,
  LogOut,
  ShieldCheck,
  Star,
} from "lucide-react";

import { useCare } from "./Context";
import { LIVE, queueInfo } from "./api";

/* ==========================================
   BRAND
========================================== */

export function Brand() {
  const { data } = useCare();

  return (
    <Link to="/" className="brand">
      <span className="brand-icon">
        <Activity size={25} />
      </span>

      <span>
        CareFlow
        <small>
          {data.settings.name || "HOSPITAL & CARE"}
        </small>
      </span>
    </Link>
  );
}

/* ==========================================
   LANGUAGE AND THEME CONTROLS
========================================== */

export function Controls() {
  const {
    theme,
    toggleTheme,
    language,
    changeLanguage,
    t,
  } = useCare();

  return (
    <div className="controls">
      <Languages size={18} />

      <select
        aria-label={t("Language")}
        value={language}
        onChange={(e) =>
          changeLanguage(e.target.value)
        }
      >
        <option value="en">EN</option>
        <option value="ta">தமிழ்</option>
        <option value="hi">हिन्दी</option>
      </select>

      <button
        type="button"
        className="icon-button"
        aria-label={t("Theme")}
        onClick={toggleTheme}
      >
        {theme === "light" ? (
          <Moon size={20} />
        ) : (
          <Sun size={20} />
        )}
      </button>
    </div>
  );
}

/* ==========================================
   PUBLIC HEADER
========================================== */

export function Header() {
  const { data, run, t } = useCare();

  const navigate = useNavigate();

  const [menu, setMenu] = useState(false);

  async function logout() {
    await run("logout");
    navigate("/");
  }

  return (
    <header className="header">
      <div className="header-inner">
        <Brand />

        <nav
          className={`navbar ${
            menu ? "nav-open" : ""
          }`}
        >
          {[
            ["/", "Home"],
            ["/doctors", "Doctors"],
            ["/about", "About"],
            ["/contact", "Contact"],
          ].map(([path, label]) => (
            <NavLink
              key={path}
              to={path}
              end={path === "/"}
              onClick={() => setMenu(false)}
            >
              {t(label)}
            </NavLink>
          ))}
        </nav>

        <div className="header-actions">
          <Controls />

          {data.user ? (
            <>
              <Link
                className="btn primary"
                to={"/" + data.user.role}
              >
                {t("Dashboard")}
              </Link>

              <button
                type="button"
                className="icon-button"
                onClick={logout}
                aria-label={t("Logout")}
              >
                <LogOut size={19} />
              </button>
            </>
          ) : (
            <>
              <Link
                className="btn secondary"
                to="/login"
              >
                {t("Login")}
              </Link>

              <Link
                className="btn primary desktop-register"
                to="/register"
              >
                {t("Register")}
              </Link>
            </>
          )}

          <button
            type="button"
            className="icon-button mobile-menu"
            onClick={() =>
              setMenu((current) => !current)
            }
            aria-label="Navigation menu"
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}

/* ==========================================
   PUBLIC FOOTER
========================================== */

export function Footer() {
  const { data, t } = useCare();

  return (
    <footer className="footer">
      <div>
        <Brand />

        <p>{data.settings.address}</p>
      </div>

      <div>
        <h3>
          {t("Hospital information")}
        </h3>

        <Link to="/doctors">
          {t("Doctors")}
        </Link>

        <Link to="/about">
          {t("About")}
        </Link>

        <Link to="/contact">
          {t("Contact")}
        </Link>
      </div>

      <div>
        <h3>{t("Register")}</h3>

        <Link to="/register">
          {t("Patient registration")}
        </Link>

        <Link to="/admin/register">
          {t("Admin registration")}
        </Link>

        <Link to="/login">
          {t("Login")}
        </Link>
      </div>

      <div>
        <ShieldCheck size={25} />

        <p>{data.settings.hours}</p>

        <p>{data.settings.contact}</p>
      </div>
    </footer>
  );
}

/* ==========================================
   PATIENT NAVIGATION
========================================== */

const patientNavigation = [
  ["", "Dashboard", LayoutDashboard],

  [
    "book",
    "Book consultation",
    CalendarDays,
  ],

  ["tokens", "My tokens", Ticket],

  ["history", "Visit history", History],

  ["profile", "Profile", UserRound],

  [
    "notifications",
    "Notifications",
    Bell,
  ],

  ["feedback", "Feedback", Star],
];

/* ==========================================
   ADMIN NAVIGATION
========================================== */

const adminNavigation = [
  ["", "Dashboard", LayoutDashboard],

  ["patients", "Patients", Users],

  ["doctors", "Doctors", Stethoscope],

  ["queue", "Queue", Ticket],

  ["analytics", "Analytics", ChartColumn],

  ["knowledge", "Knowledge base", BookOpen],

  [
    "notifications",
    "Notifications",
    Bell,
  ],

  ["feedback", "Feedback", Star],

  ["settings", "Settings", Settings],

  ["audit", "Audit history", ClipboardList],
];

/* ==========================================
   DASHBOARD LAYOUT
========================================== */

export function DashboardLayout({
  role,
  children,
}) {
  const {
    data,
    connected,
    run,
    t,
  } = useCare();

  const navigate = useNavigate();

  const [
    sidebarOpen,
    setSidebarOpen,
  ] = useState(false);

  const navigation =
    role === "admin"
      ? adminNavigation
      : patientNavigation;

  const unread =
    data.notifications.filter(
      (notification) =>
        !notification.read
    ).length;

  async function logout() {
    await run("logout");
    navigate("/");
  }

  return (
    <div className="dashboard-layout">

      {sidebarOpen && (
        <button
          type="button"
          className="sidebar-overlay"
          aria-label="Close menu"
          onClick={() =>
            setSidebarOpen(false)
          }
        />
      )}

      <aside
        className={`sidebar ${
          sidebarOpen
            ? "sidebar-open"
            : ""
        }`}
      >
        <Brand />

        <p className="sidebar-label">
          {t(
            role === "admin"
              ? "Admin workspace"
              : "Patient portal"
          )}
        </p>

        <nav>
          {navigation.map(
            ([path, label, Icon]) => (
              <NavLink
                key={path}
                end={!path}
                to={
                  "/" +
                  role +
                  (path ? "/" + path : "")
                }
                onClick={() =>
                  setSidebarOpen(false)
                }
              >
                <Icon size={19} />

                <span>{t(label)}</span>

                {path === "notifications" &&
                  unread > 0 && (
                    <b className="notification-count">
                      {unread}
                    </b>
                  )}
              </NavLink>
            )
          )}
        </nav>

        <div className="sidebar-bottom">
          <Link to="/">
            <ArrowRight size={19} />

            {t("Home")}
          </Link>

          <button
            type="button"
            onClick={logout}
          >
            <LogOut size={19} />

            {t("Logout")}
          </button>
        </div>
      </aside>

      <div className="dashboard-main">

        <header className="dashboard-header">

          <button
            type="button"
            className="icon-button mobile-menu"
            aria-label="Navigation menu"
            onClick={() =>
              setSidebarOpen(
                (current) => !current
              )
            }
          >
            <Menu />
          </button>

          <strong>
            {t(
              role === "admin"
                ? "Admin workspace"
                : "Patient portal"
            )}
          </strong>

          <div className="header-actions">

            <span className="connection">
              <i
                className={
                  connected
                    ? "online"
                    : "offline"
                }
              />

              {connected
                ? LIVE
                  ? "Connected"
                  : "Demo session"
                : "Offline"}
            </span>

            <Controls />

            <Link
              className="icon-button"
              to={
                "/" +
                role +
                "/notifications"
              }
              aria-label={t("Notifications")}
            >
              <Bell size={20} />
            </Link>

            <span className="avatar">
              {data.user?.name?.charAt(0)}
            </span>
          </div>
        </header>

        <main className="dashboard-content">
          {children}
        </main>

      </div>
    </div>
  );
}

/* ==========================================
   PAGE TITLE
========================================== */

export function PageTitle({
  title,
  description,
  action,
}) {
  const { t } = useCare();

  return (
    <div className="page-title">

      <div>
        <h1>{t(title)}</h1>

        {description && (
          <p>{t(description)}</p>
        )}
      </div>

      {action}
    </div>
  );
}

/* ==========================================
   CARD COMPONENT
========================================== */

export function Card({
  children,
  className = "",
}) {
  return (
    <section
      className={`card ${className}`}
    >
      {children}
    </section>
  );
}

/* ==========================================
   FORM FIELD
========================================== */

export function Field({
  label,
  children,
  ...props
}) {
  const { t } = useCare();

  return (
    <label className="field">

      <span>{t(label)}</span>

      {children || (
        <input {...props} />
      )}
    </label>
  );
}

/* ==========================================
   SELECT COMPONENT
========================================== */

export function Select({
  label,
  options,
  value,
  onChange,
  required,
}) {
  const { t } = useCare();

  return (
    <Field label={label}>
      <select
        value={value}
        required={required}
        onChange={(e) =>
          onChange(e.target.value)
        }
      >
        {options.map((option) => {
          const optionValue =
            typeof option === "string"
              ? option
              : option.value;

          const text =
            typeof option === "string"
              ? option
              : option.label;

          return (
            <option
              key={optionValue}
              value={optionValue}
            >
              {t(text)}
            </option>
          );
        })}
      </select>
    </Field>
  );
}

/* ==========================================
   STATUS COMPONENT
========================================== */

export function Status({ value }) {
  const { t } = useCare();

  return (
    <span className={`status ${value}`}>
      <i />

      {t(value)}
    </span>
  );
}

/* ==========================================
   ERROR MESSAGE
========================================== */

export function ErrorMessage({
  error,
}) {
  return error ? (
    <div
      className="error-message"
      role="alert"
    >
      {error}
    </div>
  ) : null;
}

/* ==========================================
   EMPTY STATE
========================================== */

export function Empty({
  text = "No records yet",
}) {
  const { t } = useCare();

  return (
    <div className="empty">
      <ClipboardList size={32} />

      <p>{t(text)}</p>
    </div>
  );
}

/* ==========================================
   STATISTICS CARD
========================================== */

export function Stat({
  title,
  value,
  icon: Icon,
  color = "",
}) {
  const { t } = useCare();

  return (
    <Card className={`stat ${color}`}>
      <div>
        <span>{t(title)}</span>

        {Icon && <Icon size={22} />}
      </div>

      <strong>{value}</strong>
    </Card>
  );
}

/* ==========================================
   PATIENT TOKEN CARD
========================================== */

export function TokenCard({ token }) {
  const { data, t } = useCare();

  const doctor = data.doctors.find(
    (item) =>
      item.id === token.doctorId
  );

  const queue =
    token.queue ||
    queueInfo(
      data.tokens,
      token,
      data.doctors
    );

  return (
    <Card className="token-card">

      <div className="token-header">

        <div>
          <small>
            {t("Your consultation")}
          </small>

          <h2>{token.number}</h2>

          <p>
            {doctor?.name} | {t("Room")}{" "}
            {doctor?.room}
          </p>
        </div>

        <Status value={token.status} />

      </div>

      <div className="token-stats">

        <div>
          <small>
            {t("Now serving")}
          </small>

          <strong>
            {queue.serving}
          </strong>
        </div>

        <div>
          <small>
            {t("Patients ahead")}
          </small>

          <strong>
            {token.status === "waiting"
              ? queue.ahead
              : "—"}
          </strong>
        </div>

        <div>
          <small>
            {t("Estimated wait")}
          </small>

          <strong>
            {queue.wait === null ||
            queue.wait === undefined
              ? "—"
              : `${queue.wait} ${t(
                  "Minutes"
                )}`}
          </strong>
        </div>

      </div>

      <div className="token-footer">

        <span>{token.date}</span>

        <span>
          {t("Queue position")}:{" "}
          {queue.position ?? "—"}
        </span>

      </div>
    </Card>
  );
}

/* ==========================================
   MULTILINGUAL CHATBOT CONFIGURATION
========================================== */

const CHAT_TEXT = {
  en: {
    title: "Hospital Assistant",

    subtitle: "CareFlow AI Assistant",

    welcome:
      "Hello! Welcome to CareFlow. I can help you with doctor availability, hospital information, consultation booking and token tracking. How can I assist you today?",

    placeholder: "Ask CareFlow...",

    thinking: "CareFlow is thinking...",

    error:
      "Sorry, something went wrong. Please try again.",

    empty:
      "Sorry, I could not generate a response. Please try again.",

    privacy:
      "Please do not share passwords, personal details or medical records here.",

    suggestions: [
      "Doctor availability",
      "Visiting hours",
      "How do I book a token?",
    ],
  },

  ta: {
    title: "மருத்துவமனை உதவியாளர்",

    subtitle: "CareFlow AI உதவியாளர்",

    welcome:
      "வணக்கம்! CareFlow உங்களை வரவேற்கிறது. மருத்துவர் விவரங்கள், மருத்துவமனை நேரம், முன்பதிவு மற்றும் டோக்கன் நிலை குறித்து என்னிடம் கேட்கலாம்.",

    placeholder:
      "உங்கள் கேள்வியைக் கேளுங்கள்...",

    thinking:
      "CareFlow பதிலைத் தயாரிக்கிறது...",

    error:
      "மன்னிக்கவும். மீண்டும் முயற்சிக்கவும்.",

    empty:
      "பதிலை உருவாக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.",

    privacy:
      "கடவுச்சொற்கள், தனிப்பட்ட தகவல்கள் மற்றும் மருத்துவப் பதிவுகளை இங்கு பகிர வேண்டாம்.",

    suggestions: [
      "மருத்துவர் கிடைக்கும் நேரம்",
      "மருத்துவமனை நேரம்",
      "டோக்கன் முன்பதிவு செய்வது எப்படி?",
    ],
  },

  hi: {
    title: "अस्पताल सहायक",

    subtitle: "CareFlow AI सहायक",

    welcome:
      "नमस्ते! CareFlow में आपका स्वागत है। आप डॉक्टर की उपलब्धता, अस्पताल का समय, अपॉइंटमेंट और टोकन की स्थिति के बारे में पूछ सकते हैं।",

    placeholder:
      "अपना प्रश्न पूछें...",

    thinking:
      "CareFlow उत्तर तैयार कर रहा है...",

    error:
      "क्षमा करें। कृपया फिर से प्रयास करें।",

    empty:
      "उत्तर उपलब्ध नहीं है। कृपया फिर से प्रयास करें।",

    privacy:
      "कृपया पासवर्ड, व्यक्तिगत जानकारी या मेडिकल रिकॉर्ड साझा न करें।",

    suggestions: [
      "डॉक्टर की उपलब्धता",
      "अस्पताल का समय",
      "टोकन कैसे बुक करें?",
    ],
  },
};

/* ==========================================
   DUPLICATE TEXT PROTECTION
========================================== */

function cleanChatText(value) {
  const text = String(value ?? "").trim();

  if (!text) {
    return "";
  }

  /*
    Remove an exact duplicated full message.

    Example:
    What is CareFlow?What is CareFlow?

    Result:
    What is CareFlow?

    Only exact repeated halves are removed.
  */

  if (
    text.length >= 16 &&
    text.length % 2 === 0
  ) {
    const middle = text.length / 2;

    const first = text
      .slice(0, middle)
      .trim();

    const second = text
      .slice(middle)
      .trim();

    if (
      first.length >= 8 &&
      first === second
    ) {
      return first;
    }
  }

  return text;
}

/* ==========================================
   CHATBOT RESPONSE SOURCE LABEL
========================================== */

function getChatSourceLabel(source) {
  switch (source) {
    case "GEMINI":
      return "✦ Gemini AI Assisted";

    case "DATABASE":
      return "✓ Verified Hospital Database";

    case "RULE_BASED":
      return "Hospital Assistant";

    case "ERROR":
      return "Connection error";

    default:
      return "";
  }
}

/* ==========================================
   CAREFLOW INTELLIGENT AI CHATBOT
   VERSION 3
========================================== */

export function Chatbot() {
  const {
    run,
    t,
    language,
  } = useCare();

  const chatText =
    CHAT_TEXT[language] ||
    CHAT_TEXT.en;

  /* Chatbot state */

  const [open, setOpen] =
    useState(false);

  const [messages, setMessages] =
    useState([]);

  const [input, setInput] =
    useState("");

  const [loading, setLoading] =
    useState(false);

  /* DOM references */

  const messagesEnd =
    useRef(null);

  const inputRef =
    useRef(null);

  /* Prevent simultaneous submissions */

  const sendingRef =
    useRef(false);

  /* Unique message identifiers */

  const messageIdRef =
    useRef(0);

  function nextMessageId() {
    messageIdRef.current += 1;

    return messageIdRef.current;
  }

  /* Automatically scroll to latest message */

  useEffect(() => {
    if (open) {
      messagesEnd.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
  }, [
    messages,
    loading,
    open,
  ]);

  /* Automatically focus the input */

  useEffect(() => {
    if (open && !loading) {
      inputRef.current?.focus();
    }
  }, [
    open,
    loading,
  ]);

  /* ==========================================
     SEND MESSAGE
  ========================================== */

  async function sendMessage(value) {
    const question =
      cleanChatText(value);

    /* Empty message protection */

    if (!question) {
      return;
    }

    /* Prevent double submissions */

    if (sendingRef.current) {
      return;
    }

    /* Match backend message limit */

    if (question.length > 500) {
      return;
    }

    /*
      Lock immediately.

      Unlike React state, this ref updates
      synchronously and prevents a second
      submission before the next render.
    */

    sendingRef.current = true;

    setLoading(true);

    setInput("");

    const userMessage = {
      id: nextMessageId(),

      type: "user",

      text: question,
    };

    /* Add user message exactly once */

    setMessages((current) => [
      ...current,
      userMessage,
    ]);

    try {
      console.log(
        "[CHAT UI] Sending one request"
      );

      /* Send the actual question to backend */

      
const history = messages
  .filter(
    (item) =>
      item.type === "user" ||
      (
        item.type === "bot" &&
        item.source === "GEMINI"
      )
  )
  .slice(-6)
  .map((item) => ({
    role:
      item.type === "user"
        ? "user"
        : "model",

    text: String(item.text).slice(0, 2000),
  }))
  .filter((item) => item.text.trim());

const response = await run("chat", {
  message: question,
  language,
  history,
});


      console.log(
        "[CHAT UI] Response source:",
        response?.source
      );

      const answer =
        cleanChatText(
          response?.answer
        ) || chatText.empty;

      const botMessage = {
        id: nextMessageId(),

        type: "bot",

        text: answer,

        source:
          response?.source ||
          "",

        references:
          Array.isArray(
            response?.references
          )
            ? response.references
            : [],
      };

      /* Add AI response exactly once */

      setMessages((current) => [
        ...current,
        botMessage,
      ]);

    } catch (error) {
      console.error(
        "[CHAT UI] Request failed:",
        error?.name
      );

      const errorMessage = {
        id: nextMessageId(),

        type: "bot",

        text: chatText.error,

        source: "ERROR",
      };

      setMessages((current) => [
        ...current,
        errorMessage,
      ]);

    } finally {
      sendingRef.current = false;

      setLoading(false);
    }
  }

  /* ==========================================
     HANDLE FORM SUBMISSION
  ========================================== */

  function handleSubmit(event) {
    event.preventDefault();

    if (sendingRef.current) {
      return;
    }

    sendMessage(input);
  }

  /* ==========================================
     CHATBOT INTERFACE
  ========================================== */

  return (
    <>
      {open && (
        <section
          className="chatbot"
          aria-label={chatText.title}
        >

          {/* CHATBOT HEADER */}

          <header>

            <span className="brand-icon">
              <MessageCircle size={20} />
            </span>

            <div>
              <strong>
                {chatText.title}
              </strong>

              <small>
                {LIVE
                  ? chatText.subtitle
                  : "Demo FAQ Assistant"}
              </small>
            </div>

            <button
              type="button"
              className="icon-button"
              onClick={() =>
                setOpen(false)
              }
              aria-label="Close assistant"
            >
              <X />
            </button>

          </header>

          {/* CHAT MESSAGE CONTAINER */}

          <div
            className="chat-messages"
            role="log"
            aria-live="polite"
          >

            {/* WELCOME MESSAGE */}

            <div className="message bot">
              {chatText.welcome}

              <small
                style={{
                  display: "block",

                  marginTop: "10px",

                  fontSize: "10px",

                  opacity: 0.75,

                  lineHeight: "1.4",
                }}
              >
                {chatText.privacy}
              </small>
            </div>

            {/* CHAT HISTORY */}

            {messages.map((message) => (
              <div
                className={`message ${message.type}`}
                key={message.id}
              >

                {/* Render message text only once */}

                <div
                  style={{
                    whiteSpace: "pre-wrap",

                    overflowWrap: "anywhere",

                    lineHeight: "1.6",
                  }}
                >
                  {message.text}
                </div>

                {/* RESPONSE SOURCE */}

                {message.type === "bot" &&
                  message.source && (
                    <small
                      style={{
                        display: "block",

                        marginTop: "8px",

                        fontSize: "10px",

                        opacity: 0.7,
                      }}
                    >
                      {getChatSourceLabel(
                        message.source
                      )}
                    </small>
                  )}

              </div>
            ))}

            {/* AI LOADING INDICATOR */}

            {loading && (
              <div
                className="message bot"
                role="status"
              >
                <span
                  style={{
                    display: "flex",

                    alignItems: "center",

                    gap: "8px",
                  }}
                >
                  <span
                    style={{
                      width: "8px",

                      height: "8px",

                      borderRadius: "50%",

                      background:
                        "currentColor",

                      opacity: 0.6,
                    }}
                  />

                  {chatText.thinking}
                </span>
              </div>
            )}

            {/* SCROLL ANCHOR */}

            <div ref={messagesEnd} />

          </div>

          {/* SUGGESTED QUESTIONS */}

          {!messages.length &&
            !loading && (
              <div className="chat-suggestions">

                {chatText.suggestions.map(
                  (question) => (
                    <button
                      type="button"
                      key={question}
                      disabled={loading}
                      onClick={() =>
                        sendMessage(question)
                      }
                    >
                      {question}
                    </button>
                  )
                )}

              </div>
            )}

          {/* CHAT INPUT FORM */}

          <form onSubmit={handleSubmit}>

            <input
              ref={inputRef}

              type="text"

              value={input}

              aria-label={t("Message")}

              onChange={(event) =>
                setInput(
                  event.target.value
                )
              }

              placeholder={
                chatText.placeholder
              }

              disabled={loading}

              autoComplete="off"

              maxLength={500}
            />

            <button
              type="submit"

              className="btn primary"

              disabled={
                loading ||
                !input.trim()
              }

              aria-label={t("Send")}
            >
              <Send size={19} />
            </button>

          </form>

        </section>
      )}

      {/* FLOATING CHATBOT BUTTON */}

      <button
        type="button"

        className="chat-toggle"

        onClick={() =>
          setOpen(
            (current) => !current
          )
        }

        aria-label={t("Hospital assistant")}

        aria-expanded={open}
      >
        {open ? (
          <X />
        ) : (
          <MessageCircle />
        )}
      </button>

    </>
  );
}

/* ==========================================
   END OF COMPONENTS.JSX
========================================== */
