import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";

import {
  Users,
  Clock3,
  CheckCircle2,
  Stethoscope,
  Plus,
  Download,
  RefreshCw,
  Ticket,
} from "lucide-react";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

import { useCare } from "./Context";

import {
  Card,
  PageTitle,
  Stat,
  Status,
  Field,
  Select,
  ErrorMessage,
  Empty,
} from "./Components";

import {
  today,
  transitions,
  queueInfo,
} from "./api";

import { BookConsultation } from "./PatientPages";

function countBy(rows, getKey) {
  const result = {};

  rows.forEach((row) => {
    const key = getKey(row) || "Unknown";
    result[key] = (result[key] || 0) + 1;
  });

  return Object.entries(result).map(([name, value]) => ({
    name,
    value,
  }));
}

function ageGroup(age) {
  if (age === undefined || age === null || age === "") {
    return "Unknown";
  }

  age = Number(age);

  if (age < 18) return "0-17";
  if (age < 30) return "18-29";
  if (age < 45) return "30-44";
  if (age < 60) return "45-59";

  return "60+";
}

function exportCSV(filename, rows) {
  const csv = rows
    .map((row) =>
      row
        .map((value) => {
          const safe = String(value ?? "")
            .replace(/^[=+\-@\t\r]/, (match) => "'" + match)
            .replaceAll('"', '""');

          return '"' + safe + '"';
        })
        .join(",")
    )
    .join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = filename;
  anchor.click();

  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function AnalyticsChart({ title, rows, line = false }) {
  const { t } = useCare();

  const Chart = line ? LineChart : BarChart;

  return (
    <Card className="chart-card">
      <h3>{t(title)}</h3>

      {rows.length ? (
        <ResponsiveContainer width="100%" height={250}>
          <Chart
            data={rows}
            margin={{ top: 15, left: -15, right: 20, bottom: 10 }}
          >
            <CartesianGrid
              stroke="var(--border)"
              strokeDasharray="4 4"
              vertical={false}
            />

            <XAxis
              dataKey="name"
              interval="preserveStartEnd"
              tick={{ fontSize: 11, fill: "var(--muted)" }}
              tickFormatter={(value) =>
                value.length > 13 ? value.slice(0, 11) + "…" : value
              }
              height={35}
            />

            <YAxis
              allowDecimals={false}
              tick={{ fontSize: 11, fill: "var(--muted)" }}
            />

            <Tooltip
              contentStyle={{
                backgroundColor: "var(--surface)",
                color: "var(--text)",
                border: "1px solid var(--border)",
                borderRadius: 10,
              }}
            />

            {line ? (
              <Line
                type="monotone"
                dataKey="value"
                stroke="#0D9488"
                strokeWidth={3}
                dot={{ r: 3 }}
              />
            ) : (
              <Bar
                dataKey="value"
                fill="#0D9488"
                radius={[7, 7, 0, 0]}
                maxBarSize={48}
              />
            )}
          </Chart>
        </ResponsiveContainer>
      ) : (
        <Empty />
      )}
    </Card>
  );
}

export function AdminDashboard() {
  const { data, refresh, t } = useCare();

  const visits = data.tokens.filter((token) => token.date === today());

  const departments = countBy(
    visits,
    (token) =>
      data.doctors.find((doctor) => doctor.id === token.doctorId)?.department
  );

  return (
    <>
      <PageTitle
        title="Dashboard"
        description={t("Today") + " | " + today()}
        action={
          <button className="btn secondary" onClick={refresh}>
            <RefreshCw size={17} />
            {t("Refresh")}
          </button>
        }
      />

      <div className="grid four">
        <Stat title="Total visits" value={visits.length} icon={Users} />

        <Stat
          title="Waiting"
          value={visits.filter((token) => token.status === "waiting").length}
          icon={Clock3}
          color="amber"
        />

        <Stat
          title="Completed"
          value={visits.filter((token) => token.status === "completed").length}
          icon={CheckCircle2}
          color="green"
        />

        <Stat
          title="Doctors available"
          value={data.doctors.filter((doctor) => doctor.available).length}
          icon={Stethoscope}
        />
      </div>

      <div className="grid two space-top">
        <AnalyticsChart title="Visits by department" rows={departments} />

        <Card>
          <div className="section-heading compact">
            <h3>{t("Live queue")}</h3>

            <Link to="/admin/queue">{t("View all")}</Link>
          </div>

          {data.doctors.map((doctor) => (
            <div className="doctor-queue-row" key={doctor.id}>
              <span className="feature-icon">
                <Stethoscope size={20} />
              </span>

              <div>
                <strong>{doctor.name}</strong>

                <small>
                  {t(doctor.department)} |{" "}
                  {
                    visits.filter(
                      (token) =>
                        token.doctorId === doctor.id &&
                        token.status === "waiting"
                    ).length
                  }{" "}
                  {t("waiting")}
                </small>
              </div>

              <span
                className={`status ${
                  doctor.available ? "completed" : "cancelled"
                }`}
              >
                {t(doctor.available ? "Available" : "Unavailable")}
              </span>
            </div>
          ))}
        </Card>
      </div>

      <div className="section-heading">
        <h2>{t("Audit history")}</h2>
        <Link to="/admin/audit">{t("View all")}</Link>
      </div>

      <Card>
        {data.audit.length ? (
          data.audit.slice(0, 5).map((entry) => (
            <div className="record-row" key={entry.id}>
              <div>
                <strong>{entry.action}</strong>
                <small>{entry.actor}</small>
              </div>

              <small>{new Date(entry.at).toLocaleString()}</small>
            </div>
          ))
        ) : (
          <Empty />
        )}
      </Card>
    </>
  );
}

const emptyPatient = {
  name: "",
  email: "",
  password: "",
  age: "",
  city: "",
  phone: "",
};

export function ManagePatients() {
  const { data, run, t } = useCare();

  const [search, setSearch] = useState("");
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");

  const patients = data.users.filter(
    (user) =>
      user.active &&
      `${user.name} ${user.email} ${user.city}`
        .toLowerCase()
        .includes(search.toLowerCase())
  );

  async function save(e) {
    e.preventDefault();
    setError("");

    try {
      await run(
        form.id ? "updatePatient" : "createPatient",
        form,
        "Saved successfully"
      );

      setForm(null);
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove(patient) {
    if (!window.confirm(`Deactivate ${patient.name}?`)) return;

    try {
      await run(
        "removePatient",
        { id: patient.id },
        "Saved successfully"
      );

      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  function field(key, label, type = "text", extra = {}) {
    return (
      <Field
        label={label}
        type={type}
        value={form[key] ?? ""}
        onChange={(e) =>
          setForm((current) => ({
            ...current,
            [key]: e.target.value,
          }))
        }
        {...extra}
      />
    );
  }

  return (
    <>
      <PageTitle
        title="Patients"
        action={
          <button
            className="btn primary"
            onClick={() => setForm({ ...emptyPatient })}
          >
            <Plus size={18} />
            {t("Add patient")}
          </button>
        }
      />

      <ErrorMessage error={error} />

      {form && (
        <Card className="space-bottom">
          <h3>{t(form.id ? "Edit" : "Add patient")}</h3>

          <form className="form-stack" onSubmit={save}>
            <div className="grid three">
              {field("name", "Full name", "text", { required: true })}

              {field("email", "Email", "email", {
                required: true,
                readOnly: Boolean(form.id),
              })}

              {!form.id &&
                field("password", "Password", "password", {
                  required: true,
                  minLength: 8,
                })}

              {field("age", "Age", "number", {
                min: 0,
                max: 120,
                required: true,
              })}

              {field("city", "City", "text", { required: true })}
              {field("phone", "Phone", "tel")}
            </div>

            <div className="button-group">
              <button className="btn primary">{t("Save")}</button>

              <button
                className="btn secondary"
                type="button"
                onClick={() => setForm(null)}
              >
                {t("Cancel")}
              </button>
            </div>
          </form>
        </Card>
      )}

      <Card>
        <div className="filters">
          <Field
            label="Search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Name, email or city"
          />
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                {["Patient", "Email", "Age", "City", "Actions"].map((label) => (
                  <th key={label}>{t(label)}</th>
                ))}
              </tr>
            </thead>

            <tbody>
              {patients.map((patient) => (
                <tr key={patient.id}>
                  <td>{patient.name}</td>
                  <td>{patient.email}</td>
                  <td>{patient.age}</td>
                  <td>{patient.city}</td>

                  <td>
                    <div className="button-group">
                      <button
                        className="btn secondary small"
                        onClick={() => setForm({ ...patient })}
                      >
                        {t("Edit")}
                      </button>

                      <button
                        className="btn danger small"
                        onClick={() => remove(patient)}
                      >
                        {t("Remove")}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {!patients.length && <Empty />}
        </div>
      </Card>
    </>
  );
}

const emptyDoctor = {
  name: "",
  department: "General Medicine",
  qualification: "",
  room: "",
  hours: "09:00 AM - 05:00 PM",
  duration: 12,
  available: true,
};

export function ManageDoctors() {
  const { data, run, t } = useCare();
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");

  async function save(e) {
    e.preventDefault();

    try {
      await run(
        "saveDoctor",
        { ...form, duration: Number(form.duration) },
        "Saved successfully"
      );

      setForm(null);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  async function toggle(doctor) {
    try {
      await run(
        "saveDoctor",
        { ...doctor, available: !doctor.available },
        "Saved successfully"
      );
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <PageTitle
        title="Doctors"
        action={
          <button
            className="btn primary"
            onClick={() => setForm({ ...emptyDoctor })}
          >
            <Plus size={18} />
            {t("Add doctor")}
          </button>
        }
      />

      <ErrorMessage error={error} />

      {form && (
        <Card className="space-bottom">
          <form className="form-stack" onSubmit={save}>
            <div className="grid three">
              {[
                ["name", "Full name"],
                ["department", "Department"],
                ["qualification", "Qualification"],
                ["room", "Room"],
                ["hours", "Consultation hours"],
                ["duration", "Minutes"],
              ].map(([key, label]) => (
                <Field
                  key={key}
                  label={label}
                  type={key === "duration" ? "number" : "text"}
                  min={key === "duration" ? 1 : undefined}
                  max={key === "duration" ? 180 : undefined}
                  required
                  value={form[key]}
                  onChange={(e) =>
                    setForm((current) => ({
                      ...current,
                      [key]: e.target.value,
                    }))
                  }
                />
              ))}
            </div>

            <label className="check-line">
              <input
                type="checkbox"
                checked={form.available}
                onChange={(e) =>
                  setForm((current) => ({
                    ...current,
                    available: e.target.checked,
                  }))
                }
              />
              {t("Available")}
            </label>

            <div className="button-group">
              <button className="btn primary">{t("Save")}</button>

              <button
                className="btn secondary"
                type="button"
                onClick={() => setForm(null)}
              >
                {t("Cancel")}
              </button>
            </div>
          </form>
        </Card>
      )}

      <div className="grid three">
        {data.doctors.map((doctor) => (
          <Card key={doctor.id} className="doctor-card">
            <div className="doctor-top">
              <span className="feature-icon">
                <Stethoscope size={27} />
              </span>

              <span
                className={`status ${
                  doctor.available ? "completed" : "cancelled"
                }`}
              >
                {t(doctor.available ? "Available" : "Unavailable")}
              </span>
            </div>

            <h3>{doctor.name}</h3>
            <p>{t(doctor.department)}</p>
            <p>{doctor.qualification}</p>

            <small>
              {doctor.hours} | {t("Room")} {doctor.room}
            </small>

            <div className="button-group space-top">
              <button
                className="btn secondary"
                onClick={() => setForm({ ...doctor })}
              >
                {t("Edit")}
              </button>

              <button className="btn primary" onClick={() => toggle(doctor)}>
                {t(doctor.available ? "Unavailable" : "Available")}
              </button>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}

export function QueueManagement() {
  const { data, run, t } = useCare();

  const [date, setDate] = useState(today());
  const [doctorId, setDoctorId] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [booking, setBooking] = useState(false);

  const tokens = data.tokens
    .filter(
      (token) =>
        token.date === date &&
        (!doctorId || token.doctorId === doctorId) &&
        (!status || token.status === status)
    )
    .sort(
      (a, b) =>
        a.doctorId.localeCompare(b.doctorId) || a.sequence - b.sequence
    );

  async function changeStatus(token, newStatus) {
    if (!newStatus) return;

    let newDate;

    if (newStatus === "rescheduled") {
      newDate = window.prompt("New consultation date (YYYY-MM-DD)");

      if (!newDate) return;
    }

    try {
      setError("");

      await run(
        "status",
        {
          id: token.id,
          status: newStatus,
          date: newDate,
        },
        "Saved successfully"
      );
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <PageTitle
        title="Live queue"
        action={
          <button
            className="btn primary"
            onClick={() => setBooking(!booking)}
          >
            <Plus size={18} />
            {t("Book consultation")}
          </button>
        }
      />

      {booking && (
        <div className="space-bottom">
          <BookConsultation admin />
        </div>
      )}

      <ErrorMessage error={error} />

      <div className="grid four space-bottom">
        <Stat title="Total visits" value={tokens.length} icon={Ticket} />

        <Stat
          title="Waiting"
          value={tokens.filter((token) => token.status === "waiting").length}
          icon={Clock3}
          color="amber"
        />

        <Stat
          title="consulting"
          value={tokens.filter((token) => token.status === "consulting").length}
          icon={Stethoscope}
        />

        <Stat
          title="Completed"
          value={tokens.filter((token) => token.status === "completed").length}
          icon={CheckCircle2}
          color="green"
        />
      </div>

      <Card>
        <div className="filters">
          <Field
            label="Date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />

          <Select
            label="Doctor"
            value={doctorId}
            onChange={setDoctorId}
            options={[
              { value: "", label: "All doctors" },
              ...data.doctors.map((doctor) => ({
                value: doctor.id,
                label: doctor.name,
              })),
            ]}
          />

          <Select
            label="Status"
            value={status}
            onChange={setStatus}
            options={[
              { value: "", label: "All statuses" },
              ...Object.keys(transitions),
            ]}
          />
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                {[
                  "Token",
                  "Patient",
                  "Doctor",
                  "Status",
                  "Queue position",
                  "Actions",
                ].map((label) => (
                  <th key={label}>{t(label)}</th>
                ))}
              </tr>
            </thead>

            <tbody>
              {tokens.map((token) => (
                <tr key={token.id}>
                  <td>
                    <strong className="token-text">{token.number}</strong>
                  </td>

                  <td>
                    {data.users.find((user) => user.id === token.userId)
                      ?.name || "Removed patient"}
                  </td>

                  <td>
                    {data.doctors.find((doctor) => doctor.id === token.doctorId)
                      ?.name}
                  </td>

                  <td>
                    <Status value={token.status} />
                  </td>

                  <td>
                    {queueInfo(data.tokens, token, data.doctors).position ?? "—"}
                  </td>

                  <td>
                    {transitions[token.status]?.length ? (
                      <select
                        className="action-select"
                        value=""
                        onChange={(e) => changeStatus(token, e.target.value)}
                        aria-label={`Update ${token.number}`}
                      >
                        <option value="">{t("Actions")}</option>

                        {transitions[token.status].map((next) => (
                          <option key={next} value={next}>
                            {t(next)}
                          </option>
                        ))}
                      </select>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {!tokens.length && <Empty />}
        </div>
      </Card>
    </>
  );
}

export function Analytics() {
  const { data, refresh, t } = useCare();

  const [from, setFrom] = useState(
    today(new Date(Date.now() - 7 * 86400000))
  );

  const [to, setTo] = useState(today());
  const [clock, setClock] = useState(new Date());

  useEffect(() => {
    const interval = setInterval(() => {
      setClock(new Date());
      refresh();
    }, 60000);

    return () => clearInterval(interval);
  }, [refresh]);

  const visits = data.tokens.filter(
    (token) => token.date >= from && token.date <= to
  );

  const completed = visits.filter(
    (token) => token.status === "completed"
  );

  const waitingTimes = completed
    .filter((token) => token.startedAt && token.createdAt)
    .map(
      (token) =>
        (Date.parse(token.startedAt) - Date.parse(token.createdAt)) / 60000
    )
    .filter((value) => value >= 0);

  const averageWait = waitingTimes.length
    ? Math.round(
        waitingTimes.reduce((total, value) => total + value, 0) /
          waitingTimes.length
      ) + " min"
    : "—";

  const daily = countBy(visits, (token) => token.date).sort(
    (a, b) => a.name.localeCompare(b.name)
  );

  const hourly = countBy(
    visits,
    (token) =>
      new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        hourCycle: "h23",
      }).format(new Date(token.createdAt)) + ":00"
  ).sort((a, b) => a.name.localeCompare(b.name));

  const minuteEvents = Array.from({ length: 15 }, (_, i) => {
    const minute = Math.floor(
      (clock.getTime() - (14 - i) * 60000) / 60000
    );

    return {
      name: new Date(minute * 60000).toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Kolkata",
      }),

      value: data.events.filter(
        (event) => Math.floor(Date.parse(event.at) / 60000) === minute
      ).length,
    };
  });

  const charts = [
    {
      title: "Visits by department",
      rows: countBy(
        visits,
        (token) =>
          data.doctors.find((doctor) => doctor.id === token.doctorId)
            ?.department
      ),
    },
    {
      title: "Age groups",
      rows: countBy(visits, (token) => ageGroup(token.ageAtVisit)),
    },
    {
      title: "Visitors by city",
      rows: countBy(visits, (token) => token.cityAtVisit),
    },
    {
      title: "Visit categories",
      rows: countBy(visits, (token) => token.category),
    },
    {
      title: "Health concern (optional)",
      rows: countBy(visits, (token) => token.healthCategory),
    },
    {
      title: "Daily trend",
      rows: daily,
      line: true,
    },
    {
      title: "Hourly traffic",
      rows: hourly,
      line: true,
    },
    {
      title: "Queue events",
      rows: minuteEvents,
      line: true,
    },
    {
      title: "Status",
      rows: countBy(visits, (token) => token.status),
    },
    {
      title: "Doctors",
      rows: countBy(
        visits,
        (token) =>
          data.doctors.find((doctor) => doctor.id === token.doctorId)
            ?.name
      ),
    },
  ];

  function download() {
    exportCSV("CareFlow_Analytics.csv", [
      ["Analysis", "Category", "Count"],
      ...charts.flatMap((chart) =>
        chart.rows.map((row) => [
          chart.title,
          row.name,
          row.value,
        ])
      ),
    ]);
  }

  return (
    <>
      <PageTitle
        title="Analytics"
        description={"Last refresh: " + clock.toLocaleTimeString()}
        action={
          <button className="btn secondary" onClick={download}>
            <Download size={18} />
            {t("Export CSV")}
          </button>
        }
      />

      <Card className="space-bottom">
        <div className="filters">
          <Field
            label="From"
            type="date"
            value={from}
            max={to}
            onChange={(e) => setFrom(e.target.value)}
          />

          <Field
            label="To"
            type="date"
            value={to}
            min={from}
            onChange={(e) => setTo(e.target.value)}
          />
        </div>
      </Card>

      <div className="grid four">
        <Stat title="Total visits" value={visits.length} icon={Users} />

        <Stat
          title="Completed"
          value={completed.length}
          icon={CheckCircle2}
          color="green"
        />

        <Stat title="Average wait" value={averageWait} icon={Clock3} />

        <Stat
          title="cancelled"
          value={visits.filter((token) => token.status === "cancelled").length}
          icon={Ticket}
        />
      </div>

      <div className="grid two space-top">
        {charts.map((chart) => (
          <AnalyticsChart key={chart.title} {...chart} />
        ))}
      </div>

      <p className="muted space-top">
        Counts represent consultation tokens, not unique individuals.
        Health categories are self-reported and are not clinical diagnoses.
        Queue events show the last fifteen minutes of this session.
      </p>
    </>
  );
}

export function KnowledgeBase() {
  const { data, run, t } = useCare();

  const [form, setForm] = useState(null);
  const [error, setError] = useState("");

  async function save(e) {
    e.preventDefault();

    try {
      await run("saveKnowledge", form, "Saved successfully");
      setForm(null);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove(id) {
    if (!window.confirm("Remove this knowledge entry?")) return;

    try {
      await run("deleteKnowledge", { id }, "Saved successfully");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <PageTitle
        title="Knowledge base"
        action={
          <button
            className="btn primary"
            onClick={() =>
              setForm({ question: "", answer: "", keywords: "" })
            }
          >
            <Plus size={18} />
            {t("New entry")}
          </button>
        }
      />

      <ErrorMessage error={error} />

      {form && (
        <Card className="space-bottom">
          <form className="form-stack" onSubmit={save}>
            <Field
              label="Question"
              required
              value={form.question}
              onChange={(e) =>
                setForm({ ...form, question: e.target.value })
              }
            />

            <Field label="Answer">
              <textarea
                required
                value={form.answer}
                onChange={(e) =>
                  setForm({ ...form, answer: e.target.value })
                }
              />
            </Field>

            <Field
              label="Keywords"
              required
              value={form.keywords}
              onChange={(e) =>
                setForm({ ...form, keywords: e.target.value })
              }
              placeholder="doctor, hours, appointment"
            />

            <div className="button-group">
              <button className="btn primary">{t("Save")}</button>

              <button
                type="button"
                className="btn secondary"
                onClick={() => setForm(null)}
              >
                {t("Cancel")}
              </button>
            </div>
          </form>
        </Card>
      )}

      <div className="grid two">
        {data.knowledge.map((entry) => (
          <Card key={entry.id}>
            <h3>{entry.question}</h3>
            <p>{entry.answer}</p>
            <small>{entry.keywords}</small>

            <div className="button-group space-top">
              <button
                className="btn secondary"
                onClick={() => setForm({ ...entry })}
              >
                {t("Edit")}
              </button>

              <button
                className="btn danger"
                onClick={() => remove(entry.id)}
              >
                {t("Remove")}
              </button>
            </div>
          </Card>
        ))}

        {!data.knowledge.length && <Empty />}
      </div>
    </>
  );
}

export function AdminNotifications() {
  const { run, t } = useCare();

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function send(e) {
    e.preventDefault();

    try {
      await run("broadcast", { message }, "Saved successfully");
      setMessage("");
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <PageTitle title="Notifications" />

      <Card className="narrow">
        <form className="form-stack" onSubmit={send}>
          <Field label="Message">
            <textarea
              required
              maxLength={500}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </Field>

          <p>
            Send a general announcement to all active patients.
            Do not include private patient information.
          </p>

          <ErrorMessage error={error} />

          <button className="btn primary">{t("Send")}</button>
        </form>
      </Card>
    </>
  );
}

export function AdminFeedback() {
  const { data } = useCare();

  return (
    <>
      <PageTitle title="Feedback" />

      <Card>
        {data.feedback.length ? (
          data.feedback.map((item) => (
            <div className="record-row" key={item.id}>
              <div>
                <strong>
                  {item.rating}/5 |{" "}
                  {data.users.find((user) => user.id === item.userId)?.name}
                </strong>

                <p>{item.comment}</p>
              </div>

              <small>{new Date(item.at).toLocaleString()}</small>
            </div>
          ))
        ) : (
          <Empty />
        )}
      </Card>
    </>
  );
}

export function HospitalSettings() {
  const { data, run, t } = useCare();

  const [form, setForm] = useState({ ...data.settings });
  const [error, setError] = useState("");

  async function save(e) {
    e.preventDefault();

    try {
      await run("saveSettings", form, "Saved successfully");
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <PageTitle title="Settings" />

      <Card className="narrow">
        <form className="form-stack" onSubmit={save}>
          {[
            ["name", "Hospital name"],
            ["address", "Address"],
            ["hours", "Consultation hours"],
            ["contact", "Contact"],
            ["announcement", "Notice"],
          ].map(([key, label]) => (
            <Field
              key={key}
              label={label}
              value={form[key] || ""}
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

export function AuditHistory() {
  const { data } = useCare();

  return (
    <>
      <PageTitle title="Audit history" />

      <Card>
        {data.audit.length ? (
          data.audit.map((entry) => (
            <div className="record-row" key={entry.id}>
              <div>
                <strong>{entry.action}</strong>
                <small>{entry.actor}</small>
              </div>

              <small>{new Date(entry.at).toLocaleString()}</small>
            </div>
          ))
        ) : (
          <Empty />
        )}
      </Card>
    </>
  );
}