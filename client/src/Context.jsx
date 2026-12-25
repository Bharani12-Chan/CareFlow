import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from "react";

import { useTranslation } from "react-i18next";

import { api } from "./api";

const CareContext = createContext(null);

const initialData = {
  user: null,
  users: [],
  doctors: [],
  departments: [],
  tokens: [],
  notifications: [],
  knowledge: [],
  audit: [],
  events: [],
  feedback: [],
  settings: {},
};

export function CareProvider({ children }) {
  const { t, i18n } = useTranslation();

  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [connected, setConnected] = useState(false);
  const [notification, setNotification] = useState("");

  const [theme, setTheme] = useState(
    localStorage.getItem("careflow-theme") || "light"
  );

  const requestVersion = useRef(0);

  const userId = data.user?.id || null;


  /* =========================
     REFRESH SERVER DATA
  ========================= */

  const refresh = useCallback(async () => {
    const version = ++requestVersion.current;

    try {
      const result = await api.call("snapshot");

      if (version !== requestVersion.current) {
        return;
      }

      setData(result);
      setError("");
    } catch (err) {
      if (version !== requestVersion.current) {
        return;
      }

      setError(err.message);
    } finally {
      if (version === requestVersion.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);


  /* =========================
     REAL-TIME QUEUE UPDATES
  ========================= */

  useEffect(() => {
    const unsubscribe = api.subscribe(
      refresh,
      setConnected
    );

    const interval = setInterval(refresh, 60000);

    return () => {
      unsubscribe();
      clearInterval(interval);
    };
  }, [refresh, userId]);


  /* =========================
     THEME MANAGEMENT
  ========================= */

  useEffect(() => {
    document.documentElement.dataset.theme = theme;

    localStorage.setItem(
      "careflow-theme",
      theme
    );
  }, [theme]);

  function toggleTheme() {
    setTheme((value) =>
      value === "light" ? "dark" : "light"
    );
  }


  /* =========================
     LANGUAGE MANAGEMENT
  ========================= */

  useEffect(() => {
    document.documentElement.lang = i18n.language;

    localStorage.setItem(
      "careflow-language",
      i18n.language
    );
  }, [i18n.language]);


  /* =========================
     SUCCESS NOTIFICATIONS
  ========================= */

  useEffect(() => {
    if (!notification) return;

    const timer = setTimeout(() => {
      setNotification("");
    }, 3500);

    return () => clearTimeout(timer);
  }, [notification]);


  /* =========================
     EXECUTE API ACTIONS
  ========================= */

  async function run(
    action,
    body = {},
    message = ""
  ) {
    const result = await api.call(action, body);

    if (action !== "chat") {
      ++requestVersion.current;

      if (result?.settings) {
        setData(result);
        setError("");
        setLoading(false);

        // Reconcile queue updates that may have happened
        // while the mutation response was being returned.
        refresh();
      } else {
        await refresh();
      }
    }

    if (message) {
      setNotification(t(message));
    }

    return result;
  }


  return (
    <CareContext.Provider
      value={{
        data,
        loading,
        error,
        connected,
        theme,
        toggleTheme,
        notification,
        setNotification,
        refresh,
        run,
        t,

        language: i18n.language,

        changeLanguage: (language) =>
          i18n.changeLanguage(language),
      }}
    >
      {children}
    </CareContext.Provider>
  );
}

export function useCare() {
  return useContext(CareContext);
}