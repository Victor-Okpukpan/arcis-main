"use client";

import { useUI } from "./UIProvider";

export default function Toast() {
  const { toast } = useUI();
  const isError = toast.type === "error";

  return (
    <div
      id="toast"
      className={toast.visible ? "show" : ""}
      style={isError ? { borderColor: "rgba(239,68,68,0.5)" } : undefined}
    >
      <span
        className="toast-icon"
        style={{ color: isError ? "var(--red)" : "var(--green)" }}
      >
        {isError ? "✗" : "✓"}
      </span>
      <div>
        <div className="toast-title">{toast.title}</div>
        <div className="toast-sub">{toast.sub}</div>
      </div>
    </div>
  );
}
