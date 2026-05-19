"use client";

import { useState } from "react";
import Header from "./Header";
import Sidebar from "./Sidebar";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [navOpen, setNavOpen] = useState(false);

  return (
    <div className="shell">
      <div
        className={`nav-overlay${navOpen ? " open" : ""}`}
        onClick={() => setNavOpen(false)}
      />
      <Header onMenuToggle={() => setNavOpen((o) => !o)} />
      <Sidebar navOpen={navOpen} />
      <main>{children}</main>
    </div>
  );
}
