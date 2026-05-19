"use client";

import { useUI } from "./UIProvider";
import { ARC_EXPLORER } from "../lib/constants";

export default function TxModal() {
  const { modal, closeModal } = useUI();

  const icon =
    modal.status === "confirmed" ? "✅" :
    modal.status === "failed"    ? "❌" : "⏳";

  const statusText =
    modal.status === "confirmed" ? "Confirmed!" :
    modal.status === "failed"    ? "Transaction failed" :
    "Broadcasting transaction…";

  const fillColor =
    modal.status === "failed" ? "var(--red)" : undefined;

  return (
    <div className={`modal-overlay${modal.visible ? " open" : ""}`}>
      <div className="modal">
        <div className="modal-header">
          <div className="modal-title">{modal.title}</div>
          <button className="modal-close" onClick={closeModal} aria-label="Close">✕</button>
        </div>
        <div style={{ textAlign: "center", padding: "24px 0" }}>
          <div style={{ fontSize: "48px", marginBottom: "12px" }}>{icon}</div>
          <div style={{ fontSize: "16px", fontWeight: 700, marginBottom: "6px" }}>
            {statusText}
          </div>
          <div
            style={{
              fontSize: "12px",
              color: "var(--muted)",
              fontFamily: "var(--font-dm-mono), monospace",
            }}
          >
            {modal.hash ? (
              <a
                href={`${ARC_EXPLORER}/tx/${modal.hash}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: "var(--arc-light)" }}
              >
                {modal.hash.slice(0, 10)}…{modal.hash.slice(-6)} ↗
              </a>
            ) : (
              "Waiting for hash…"
            )}
          </div>
          <div className="progress-bar" style={{ margin: "20px 0" }}>
            <div
              className="progress-fill"
              style={{ width: `${modal.progress}%`, background: fillColor }}
            />
          </div>
          <div style={{ fontSize: "12px", color: "var(--muted)" }}>
            Arc Testnet · Sub-second finality · USDC gas
          </div>
        </div>
      </div>
    </div>
  );
}
