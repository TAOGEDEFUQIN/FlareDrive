import React from "react";
import ReactDOM from "react-dom/client";

import App from "./App";
import { installAuthInterceptor } from "./app/auth";

// 必须在应用发起任何 /webdav 请求之前安装
installAuthInterceptor();

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
