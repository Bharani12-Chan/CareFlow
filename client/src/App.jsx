import React, { useEffect } from "react";

import {
  Routes,
  Route,
  Navigate,
  Outlet,
  useLocation,
} from "react-router-dom";

import { useCare } from "./Context";
import { LIVE } from "./api";

import {
  Header,
  Footer,
  DashboardLayout,
  Chatbot,
  ErrorMessage,
} from "./Components";

import {
  Home,
  Doctors,
  About,
  Contact,
  Auth,
} from "./PublicPages";

import {
  PatientDashboard,
  BookConsultation,
  MyTokens,
  Profile,
  Notifications,
  Feedback,
} from "./PatientPages";

import {
  AdminDashboard,
  ManagePatients,
  ManageDoctors,
  QueueManagement,
  Analytics,
  KnowledgeBase,
  AdminNotifications,
  AdminFeedback,
  HospitalSettings,
  AuditHistory,
} from "./AdminPages";

function PublicLayout() {
  return (
    <>
      <Header />

      <main>
        <Outlet />
      </main>

      <Footer />
    </>
  );
}

function ProtectedLayout({ role }) {
  const { data } = useCare();

  if (!data.user) {
    return <Navigate to="/login" replace />;
  }

  if (data.user.role !== role) {
    return <Navigate to={"/" + data.user.role} replace />;
  }

  return (
    <DashboardLayout role={role}>
      <Outlet />
    </DashboardLayout>
  );
}

export default function App() {
  const {
    data,
    loading,
    error,
    refresh,
    notification,
    t,
  } = useCare();

  const location = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  if (loading) {
    return (
      <div className="loading-screen">
        <span className="spinner" />
        <h2>CareFlow</h2>
        <p>Loading application...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="loading-screen">
        <ErrorMessage error={error} />

        <button className="btn primary" onClick={refresh}>
          {t("Refresh")}
        </button>
      </div>
    );
  }

  return (
    <>
      {!LIVE && (
        <div className="demo-banner">
          {t("Demo only - use fictional information.")}
        </div>
      )}

      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<Home />} />

          <Route path="doctors" element={<Doctors />} />
          <Route path="about" element={<About />} />
          <Route path="contact" element={<Contact />} />

          <Route
            path="login"
            element={<Auth key="login" mode="login" />}
          />

          <Route
            path="register"
            element={
              <Auth
                key="patient-registration"
                mode="register"
                role="patient"
              />
            }
          />

          <Route
            path="admin/register"
            element={
              <Auth
                key="admin-registration"
                mode="register"
                role="admin"
              />
            }
          />
        </Route>

        <Route
          path="patient"
          element={<ProtectedLayout role="patient" />}
        >
          <Route index element={<PatientDashboard />} />
          <Route path="book" element={<BookConsultation />} />
          <Route path="tokens" element={<MyTokens />} />
          <Route path="history" element={<MyTokens history />} />
          <Route path="profile" element={<Profile />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="feedback" element={<Feedback />} />
        </Route>

        <Route
          path="admin"
          element={<ProtectedLayout role="admin" />}
        >
          <Route index element={<AdminDashboard />} />
          <Route path="patients" element={<ManagePatients />} />
          <Route path="doctors" element={<ManageDoctors />} />
          <Route path="queue" element={<QueueManagement />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="knowledge" element={<KnowledgeBase />} />
          <Route path="notifications" element={<AdminNotifications />} />
          <Route path="feedback" element={<AdminFeedback />} />
          <Route path="settings" element={<HospitalSettings />} />
          <Route path="audit" element={<AuditHistory />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <Chatbot key={data.user?.id || "guest"} />

      {notification && (
        <div className="toast" role="status">
          {notification}
        </div>
      )}
    </>
  );
}