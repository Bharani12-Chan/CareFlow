import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import App from "./App";
import { CareProvider } from "./Context";

import "./i18n";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <CareProvider>
        <App />
      </CareProvider>
    </BrowserRouter>
  </React.StrictMode>
);