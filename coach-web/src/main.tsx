import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import "./styles.css";
import "../../shared/legal/legal.css";
import "../../shared/ios-add-to-home/ios-add-to-home.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter basename="/coach">
      <App />
    </BrowserRouter>
  </React.StrictMode>
);
