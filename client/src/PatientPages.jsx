import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import {
  CalendarDays,
  Ticket,
  History,
  Bell,
  Star,
  Stethoscope,
} from "lucide-react";

import { useCare } from "./Context";

import {
  Card,
  PageTitle,
  Stat,
  TokenCard,
  Field,
  Select,
  Empty,
  ErrorMessage,
} from "./Components";

import {
  activeStatuses,
  today,
  healthCategories,
} from "./api";

const visitCategories = [
  "General consultation",
  "Follow-up",
  "Routine check-up",
  "Other",
];

export function PatientDashboard() {
  const { data, t } = useCare();

  const active = data.tokens.filter((token) =>
    activeStatuses.includes(token.status)
  );

  return (
    <>
      <PageTitle
        title="Dashboard"
        description={`${t("Welcome back")}, ${data.user.name}`}
        action={
          <Link className="btn primary" to="/patient/book">
            <CalendarDays size={19} />
            {t("Book consultation")}
          </Link>
        }
      />

      <div className="grid four">
        <Stat title="My tokens" value={active.length} icon={Ticket} />

        <Stat
          title="Completed"
          value={data.tokens.filter((t) => t.status === "completed").length}
          icon={History}
          color="green"
        />

        <Stat
          title="Notifications"
          value={data.notifications.filter((n) => !n.read).length}
          icon={Bell}
        />

        <Stat
          title="Doctors available"
          value={data.doctors.filter((d) => d.available).length}
          icon={Stethoscope}
        />
      </div>

      <div className="section-heading">
        <h2>{t("Your consultation")}</h2>
        <Link to="/patient/tokens">{t("View all")}</Link>
      </div>

      {active.length ? (
        <div className="grid two">
          {active.map((token) => (
            <TokenCard key={token.id} token={token} />
          ))}
        </div>
      ) : (
        <Card>
          <Empty text="No active token" />

          <Link className="btn primary" to="/patient/book">
            {t("Book consultation")}
          </Link>
        </Card>
      )}

      {data.settings.announcement && (
        <Card className="space-top">
          <h3>{t("Notice")}</h3>
          <p>{data.settings.announcement}</p>
        </Card>
      )}

      <div className="section-heading">
        <h2>{t("Notifications")}</h2>
        <Link to="/patient/notifications">{t("View all")}</Link>
      </div>

      <Card>
        {data.notifications.length ? (
          data.notifications
            .slice(0, 3)
            .map((item) => <NotificationRow key={item.id} item={item} />)
        ) : (
          <Empty />
        )}
      </Card>
    </>
  );
}

export function BookConsultation({ admin = false }) {
  const { data, run, t } = useCare();
  const navigate = useNavigate();

  const [params] = useSearchParams();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    userId: "",
    doctorId: params.get("doctor") || "",
    date: today(),
    category: "General consultation",
    healthCategory: "Not specified",
  });

  const set = (key, value) =>
    setForm((current) => ({ ...current, [key]: value }));

  const doctor = data.doctors.find((d) => d.id === form.doctorId);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");

    try {
      await run(
        admin ? "adminBook" : "book",
        form,
        "Saved successfully"
      );

      if (!admin) navigate("/patient/tokens");
      else set("userId", "");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageTitle title="Book consultation" />

      <div className="grid two">
        <Card>
          <form className="form-stack" onSubmit={submit}>
            {admin && (
              <Select
                label="Patient"
                value={form.userId}
                onChange={(value) => set("userId", value)}
                required
                options={[
                  { value: "", label: "Select patient" },
                  ...data.users
                    .filter((user) => user.active)
                    .map((user) => ({
                      value: user.id,
                      label: user.name,
                    })),
                ]}
              />
            )}

            <Select
              label="Doctor"
              value={form.doctorId}
              onChange={(value) => set("doctorId", value)}
              required
              options={[
                { value: "", label: "Select doctor" },
                ...data.doctors
                  .filter((doctor) => doctor.available)
                  .map((doctor) => ({
                    value: doctor.id,
                    label: doctor.name + " - " + t(doctor.department),
                  })),
              ]}
            />

            <Field
              label="Date"
              type="date"
              min={today()}
              required
              value={form.date}
              onChange={(e) => set("date", e.target.value)}
            />

            <Select
              label="Reason for visit"
              value={form.category}
              onChange={(value) => set("category", value)}
              options={visitCategories}
            />

            <Select
              label="Health concern (optional)"
              value={form.healthCategory}
              onChange={(value) => set("healthCategory", value)}
              options={healthCategories}
            />

            <ErrorMessage error={error} />

            <button className="btn primary" disabled={busy}>
              {t("Request token")}
            </button>
          </form>
        </Card>

        <Card>
          <h2>{t("Your consultation")}</h2>

          {doctor ? (
            <>
              <span className="feature-icon space-top">
                <Stethoscope />
              </span>

              <h3>{doctor.name}</h3>
              <p>{t(doctor.department)}</p>
              <p>{t("Room")} {doctor.room}</p>
              <p>{doctor.hours}</p>
              <p>{form.date}</p>

              <span
                className={`status ${
                  doctor.available ? "completed" : "cancelled"
                }`}
              >
                {t(doctor.available ? "Available" : "Unavailable")}
              </span>
            </>
          ) : (
            <Empty text="Select doctor" />
          )}

          <div className="info-box space-top">
            Waiting times are estimates. Follow hospital instructions
            and arrive before your token is called.
          </div>
        </Card>
      </div>
    </>
  );
}

export function MyTokens({ history = false }) {
  const { data, run, t } = useCare();

  const [error, setError] = useState("");

  const tokens = data.tokens
    .filter((token) =>
      history
        ? !activeStatuses.includes(token.status)
        : activeStatuses.includes(token.status)
    )
    .sort((a, b) => b.date.localeCompare(a.date));

  async function cancel(id) {
    if (!window.confirm(t("Cancel token") + "?")) return;

    try {
      setError("");
      await run("cancel", { id }, "Saved successfully");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <PageTitle
        title={history ? "Visit history" : "My tokens"}
        action={
          !history && (
            <Link className="btn primary" to="/patient/book">
              {t("Book consultation")}
            </Link>
          )
        }
      />

      <ErrorMessage error={error} />

      {tokens.length ? (
        <div className="grid two">
          {tokens.map((token) => (
            <div key={token.id}>
              <TokenCard token={token} />

              {!history &&
                ["waiting", "skipped"].includes(token.status) && (
                  <button
                    className="btn danger space-top"
                    onClick={() => cancel(token.id)}
                  >
                    {t("Cancel token")}
                  </button>
                )}
            </div>
          ))}
        </div>
      ) : (
        <Card>
          <Empty />
        </Card>
      )}
    </>
  );
}

export function Profile() {
  const { data, run, t } = useCare();

  const [form, setForm] = useState({ ...data.user });
  const [error, setError] = useState("");

  async function save(e) {
    e.preventDefault();
    setError("");

    try {
      await run("profile", form, "Saved successfully");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <PageTitle title="Profile" />

      <Card className="narrow">
        <form onSubmit={save} className="form-stack">
          <div className="avatar profile-avatar">
            {data.user.name.charAt(0)}
          </div>

          {[
            ["name", "Full name", "text"],
            ["email", "Email", "email"],
            ["age", "Age", "number"],
            ["city", "City", "text"],
            ["phone", "Phone", "tel"],
          ].map(([key, label, type]) => (
            <Field
              key={key}
              label={label}
              type={type}
              value={form[key] ?? ""}
              required={key !== "phone"}
              min={key === "age" ? 0 : undefined}
              max={key === "age" ? 120 : undefined}
              readOnly={key === "email"}
              onChange={(e) =>
                setForm((current) => ({
                  ...current,
                  [key]: e.target.value,
                }))
              }
            />
          ))}

          <ErrorMessage error={error} />

          <button className="btn primary">{t("Save")}</button>
        </form>
      </Card>
    </>
  );
}

function NotificationRow({ item }) {
  return (
    <div className={`notification-row ${item.read ? "" : "unread"}`}>
      <span className="feature-icon">
        <Bell size={19} />
      </span>

      <div>
        <strong>{item.message}</strong>
        <small>{new Date(item.at).toLocaleString()}</small>
      </div>

      {!item.read && <i className="online" />}
    </div>
  );
}

export function Notifications() {
  const { data, run, t } = useCare();
  const [error, setError] = useState("");

  async function markRead() {
    try {
      await run("readNotifications");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <PageTitle
        title="Notifications"
        action={
          <button className="btn secondary" onClick={markRead}>
            {t("Mark all read")}
          </button>
        }
      />

      <ErrorMessage error={error} />

      <Card>
        {data.notifications.length ? (
          data.notifications.map((item) => (
            <NotificationRow key={item.id} item={item} />
          ))
        ) : (
          <Empty />
        )}
      </Card>
    </>
  );
}

export function Feedback() {
  const { run, t } = useCare();

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();

    try {
      await run("feedback", { rating, comment }, "Saved successfully");

      setComment("");
      setRating(5);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <PageTitle title="Feedback" />

      <Card className="narrow">
        <form className="form-stack" onSubmit={submit}>
          <strong>{t("Rating")}</strong>

          <div className="stars">
            {[1, 2, 3, 4, 5].map((number) => (
              <button
                type="button"
                key={number}
                onClick={() => setRating(number)}
                aria-label={`${number} stars`}
              >
                <Star
                  size={29}
                  color={number <= rating ? "#F59E0B" : "#94A3B8"}
                  fill={number <= rating ? "#F59E0B" : "none"}
                />
              </button>
            ))}
          </div>

          <Field label="Comment">
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              required
              maxLength={500}
            />
          </Field>

          <ErrorMessage error={error} />

          <button className="btn primary">
            {t("Send")}
          </button>
        </form>
      </Card>
    </>
  );
}