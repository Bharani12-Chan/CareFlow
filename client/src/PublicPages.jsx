import React, { useState } from "react";

import { Link, useNavigate, useSearchParams } from "react-router-dom";

import {
  Activity,
  ArrowRight,
  HeartPulse,
  Stethoscope,
  Ticket,
  Clock3,
  MapPin,
  Phone,
  ShieldCheck,
  Users,
  CheckCircle2,
} from "lucide-react";

import { useCare } from "./Context";
import { LIVE } from "./api";

import {
  PageTitle,
  Card,
  Field,
  Select,
  ErrorMessage,
  Empty,
} from "./Components";

const departmentIcons = [
  Stethoscope,
  HeartPulse,
  Users,
  Activity,
  ShieldCheck,
];

export function Home() {
  const { data, t } = useCare();

  const bookingLink =
    data.user?.role === "patient" ? "/patient/book" : "/register";

  return (
    <>
      <section className="hero">
        <div className="hero-content">
          <span className="eyebrow">
            <i className="online" />
            {t("Your time matters.")}
          </span>

          <h1>{t("Care without the waiting room.")}</h1>

          <p>
            {t("Book your token and track your consultation queue.")}
          </p>

          <div className="button-group">
            <Link className="btn primary large" to={bookingLink}>
              {t("Book consultation")}
              <ArrowRight size={20} />
            </Link>

            <Link className="btn secondary large" to="/doctors">
              {t("Find a doctor")}
            </Link>
          </div>

          <div className="trust-line">
            <ShieldCheck size={19} />
            <span>Patient-focused access</span>
            <span>English | தமிழ் | हिन्दी</span>
          </div>
        </div>

        <div className="hero-visual">
          <div className="hero-orbit" />

          <div className="sample-ticket">
            <div className="sample-top">
              <span className="brand-icon">
                <Activity />
              </span>

              <div>
                <strong>CareFlow</strong>
                <small>{t("Live queue")}</small>
              </div>

              <span className="status waiting">
                {t("waiting")}
              </span>
            </div>

            <div className="sample-number">
              <small>{t("Your consultation")}</small>
              <h2>GM-024</h2>
              <p>General Medicine | Room 104</p>
            </div>

            <div className="sample-metrics">
              <div>
                <small>{t("Now serving")}</small>
                <strong>GM-020</strong>
              </div>

              <div>
                <small>{t("Patients ahead")}</small>
                <strong>3</strong>
              </div>

              <div>
                <small>{t("Estimated wait")}</small>
                <strong>25 min</strong>
              </div>
            </div>

            <div className="progress-track">
              <span />
            </div>

            <small>Sample queue preview</small>
          </div>

          <div className="floating-card">
            <CheckCircle2 size={25} />
            <span>
              <strong>Queue updates</strong>
              <small>Know your consultation position</small>
            </span>
          </div>
        </div>
      </section>

      <section className="public-section">
        <h2>{t("How it works")}</h2>

        <div className="grid three">
          {[
            [
              Stethoscope,
              "Choose a doctor",
              "Select your required department and available doctor.",
            ],
            [
              Ticket,
              "Get your token",
              "Book your consultation and receive a token number.",
            ],
            [
              Clock3,
              "Follow your queue",
              "Track your position and consultation status.",
            ],
          ].map(([Icon, title, description]) => (
            <Card className="feature-card" key={title}>
              <span className="feature-icon">
                <Icon size={26} />
              </span>

              <h3>{t(title)}</h3>
              <p>{description}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="public-section">
        <div className="section-heading">
          <h2>{t("Our departments")}</h2>

          <Link to="/doctors">
            {t("View all")} <ArrowRight size={17} />
          </Link>
        </div>

        <div className="department-grid">
          {data.departments.map((department, index) => {
            const Icon =
              departmentIcons[index % departmentIcons.length];

            return (
              <Link
                key={department}
                className="department-card"
                to={"/doctors?department=" + encodeURIComponent(department)}
              >
                <Icon size={26} />
                <strong>{t(department)}</strong>
                <ArrowRight size={17} />
              </Link>
            );
          })}
        </div>
      </section>

      {data.settings.announcement && (
        <section className="public-section">
          <Card>
            <h3>{t("Notice")}</h3>
            <p>{data.settings.announcement}</p>
          </Card>
        </section>
      )}
    </>
  );
}

export function Doctors() {
  const { data, t } = useCare();

  const [params] = useSearchParams();

  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState(
    params.get("department") || ""
  );

  const filtered = data.doctors.filter(
    (doctor) =>
      (!department || doctor.department === department) &&
      `${doctor.name} ${doctor.department}`
        .toLowerCase()
        .includes(search.toLowerCase())
  );

  return (
    <section className="public-page">
      <PageTitle
        title="Doctors"
        description="Browse hospital specialists and current availability."
      />

      <div className="filters">
        <Field
          label="Search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("Search")}
        />

        <Select
          label="Department"
          value={department}
          onChange={setDepartment}
          options={[
            { value: "", label: "All departments" },
            ...data.departments,
          ]}
        />
      </div>

      <div className="grid three">
        {filtered.map((doctor) => (
          <Card className="doctor-card" key={doctor.id}>
            <div className="doctor-top">
              <span className="feature-icon">
                <Stethoscope size={28} />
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
            <small>{doctor.qualification}</small>

            <div className="doctor-details">
              <span>
                <Clock3 size={17} /> {doctor.hours}
              </span>

              <span>
                <MapPin size={17} />
                {t("Room")} {doctor.room}
              </span>
            </div>

            {doctor.available ? (
              <Link
                className="btn primary block"
                to={
                  data.user?.role === "patient"
                    ? "/patient/book?doctor=" + doctor.id
                    : "/login"
                }
              >
                {t("Book consultation")}
              </Link>
            ) : (
              <button className="btn secondary block" disabled>
                {t("Unavailable")}
              </button>
            )}
          </Card>
        ))}

        {!filtered.length && <Empty />}
      </div>
    </section>
  );
}

export function About() {
  const { data, t } = useCare();

  return (
    <section className="public-page">
      <PageTitle title="About" description={data.settings.name} />

      <div className="grid two">
        <Card>
          <HeartPulse size={35} />

          <h2>{t("Care without the waiting room.")}</h2>

          <p>
            CareFlow connects patients, hospital reception and
            consultation queues in one digital platform.
          </p>

          <p>
            Patients can book consultation tokens, monitor waiting
            positions and receive status updates without repeatedly
            contacting reception.
          </p>
        </Card>

        <Card>
          <h2>{t("Facilities")}</h2>

          {[
            "Outpatient registration",
            "Department-wise consultation rooms",
            "Pharmacy and laboratory information",
            "Digital token tracking",
            "Multilingual hospital assistance",
          ].map((facility) => (
            <p className="check-line" key={facility}>
              <CheckCircle2 size={19} />
              {facility}
            </p>
          ))}

          {!LIVE && (
            <small>Illustrative facilities for the demo hospital.</small>
          )}
        </Card>
      </div>
    </section>
  );
}

export function Contact() {
  const { data } = useCare();

  return (
    <section className="public-page">
      <PageTitle title="Contact" />

      <div className="grid three">
        <Card>
          <span className="feature-icon">
            <MapPin />
          </span>

          <h3>Address</h3>
          <p>{data.settings.address}</p>
        </Card>

        <Card>
          <span className="feature-icon">
            <Clock3 />
          </span>

          <h3>Hospital timings</h3>
          <p>{data.settings.hours}</p>
        </Card>

        <Card>
          <span className="feature-icon">
            <Phone />
          </span>

          <h3>Reception</h3>
          <p>{data.settings.contact}</p>
        </Card>
      </div>

      <Card className="space-top">
        <h3>Emergency care</h3>
        <p>
          This platform handles routine outpatient queues. For urgent
          medical concerns, contact the hospital directly or local
          emergency services.
        </p>
      </Card>
    </section>
  );
}

export function Auth({ mode = "login", role = "patient" }) {
  const { run, t } = useCare();
  const navigate = useNavigate();

  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    age: "",
    city: "",
    phone: "",
    invite: "",
  });

  const set = (key, value) =>
    setForm((current) => ({ ...current, [key]: value }));

  function field(key, label, props = {}) {
    return (
      <Field
        label={label}
        value={form[key]}
        onChange={(e) => set(key, e.target.value)}
        {...props}
      />
    );
  }

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);

    try {
      const result = await run(
        mode === "login" ? "login" : "register",
        { ...form, role }
      );

      navigate("/" + result.user.role, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function fillDemo(account) {
    setForm((current) => ({
      ...current,
      email: account + "@careflow.demo",
      password: "CareFlow123!",
    }));
  }

  return (
    <section className="auth-layout">
      <div className="auth-banner">
        <span className="brand-icon">
          <HeartPulse />
        </span>

        <h1>{t("Your time matters.")}</h1>
        <p>{t("Care without the waiting room.")}</p>

        {[
          "Book consultation",
          "Live queue",
          "Hospital assistant",
        ].map((label) => (
          <div className="check-line" key={label}>
            <CheckCircle2 />
            {t(label)}
          </div>
        ))}
      </div>

      <div className="auth-form">
        <h1>
          {t(
            mode === "login"
              ? "Welcome back"
              : role === "admin"
              ? "Admin registration"
              : "Patient registration"
          )}
        </h1>

        {!LIVE && (
          <div className="info-box">
            {t("Demo only - use fictional information.")}

            {mode === "register" && role === "admin" && (
              <p>Demo invitation code: CAREFLOW-DEMO</p>
            )}
          </div>
        )}

        <form className="form-stack" onSubmit={submit}>
          {mode === "register" &&
            field("name", "Full name", { required: true })}

          {field("email", "Email", {
            type: "email",
            required: true,
            autoComplete: "email",
          })}

          {field("password", "Password", {
            type: "password",
            required: true,
            minLength: 8,
            autoComplete:
              mode === "login" ? "current-password" : "new-password",
          })}

          {mode === "register" && role === "patient" && (
            <>
              <div className="grid two">
                {field("age", "Age", {
                  type: "number",
                  min: 0,
                  max: 120,
                  required: true,
                })}

                {field("city", "City", { required: true })}
              </div>

              {field("phone", "Phone", { type: "tel" })}
            </>
          )}

          {mode === "register" &&
            role === "admin" &&
            field("invite", "Invitation code", { required: true })}

          <ErrorMessage error={error} />

          <button type="submit" className="btn primary block" disabled={busy}>
            {t(mode === "login" ? "Login" : "Create account")}
            <ArrowRight size={18} />
          </button>
        </form>

        {!LIVE && mode === "login" && (
          <div className="button-group">
            <button
              className="btn secondary"
              onClick={() => fillDemo("patient")}
            >
              {t("Patient")} demo
            </button>

            <button
              className="btn secondary"
              onClick={() => fillDemo("admin")}
            >
              {t("Administrator")} demo
            </button>
          </div>
        )}

        <div className="auth-links">
          {mode === "login" ? (
            <>
              <Link to="/register">
                {t("Patient registration")}
              </Link>

              <Link to="/admin/register">
                {t("Admin registration")}
              </Link>
            </>
          ) : (
            <Link to="/login">{t("Login")}</Link>
          )}
        </div>
      </div>
    </section>
  );
}