"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

interface SidebarProps {
  navOpen: boolean;
}

const financeLinks = [
  { href: "/", icon: "◈", label: "Dashboard" },
  { href: "/send", icon: "↗", label: "Send" },
  { href: "/bridge", icon: "⇄", label: "Bridge" },
  { href: "/swap", icon: "↻", label: "Swap" },
  { href: "/unified", icon: "◎", label: "Unified Balance", badge: "NEW" },
];

const monitorLinks = [
  { href: "/activity", icon: "≡", label: "Activity" },
  { href: "/network", icon: "⬡", label: "Network" },
];

export default function Sidebar({ navOpen }: SidebarProps) {
  const pathname = usePathname();

  return (
    <nav className={navOpen ? "open" : ""}>
      <div className="nav-section">Finance</div>
      {financeLinks.map(({ href, icon, label, badge }) => (
        <Link
          key={href}
          href={href}
          className={`nav-item${pathname === href ? " active" : ""}`}
        >
          <span className="nav-icon">{icon}</span>
          {label}
          {badge && <span className="nav-badge">{badge}</span>}
        </Link>
      ))}

      <div className="nav-section">Monitor</div>
      {monitorLinks.map(({ href, icon, label }) => (
        <Link
          key={href}
          href={href}
          className={`nav-item${pathname === href ? " active" : ""}`}
        >
          <span className="nav-icon">{icon}</span>
          {label}
        </Link>
      ))}

      <div style={{ marginTop: "auto", paddingTop: "20px" }}>
        <div
          style={{
            padding: "12px",
            background: "rgba(91,106,255,0.06)",
            borderRadius: "8px",
            border: "1px solid rgba(91,106,255,0.12)",
          }}
        >
          <div style={{ fontSize: "11px", fontWeight: 600, marginBottom: "4px" }}>
            Arc Testnet
          </div>
          <div
            style={{
              fontFamily: "var(--font-dm-mono), monospace",
              fontSize: "9px",
              color: "var(--muted)",
              lineHeight: 1.6,
            }}
          >
            Gas token: USDC
            <br />
            Finality: &lt;1 second
            <br />
            Base fee: 20 Gwei
            <br />
            EVM: Compatible
          </div>
          <a
            href="https://faucet.circle.com"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: "block",
              marginTop: "8px",
              textAlign: "center",
              padding: "5px",
              background: "rgba(39,117,202,0.2)",
              borderRadius: "6px",
              fontSize: "10px",
              color: "var(--usdc-light)",
              textDecoration: "none",
              fontFamily: "var(--font-dm-mono), monospace",
              border: "1px solid rgba(39,117,202,0.2)",
            }}
          >
            + Get testnet USDC
          </a>
        </div>
      </div>
    </nav>
  );
}
