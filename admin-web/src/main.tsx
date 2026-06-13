import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { redirectAdminFromCoachPortal } from "./lib/portalHost";
import "./styles.css";
import "../../shared/legal/legal.css";
import "../../shared/ios-add-to-home/ios-add-to-home.css";

redirectAdminFromCoachPortal();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter basename="/admin">
      <App />
    </BrowserRouter>
  </React.StrictMode>
);
