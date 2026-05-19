"use client";

import { useEffect, useRef, useState } from "react";
import { useAccount, useDisconnect, useSwitchChain } from "wagmi";
import { useConnectModal } from "@rainbow-me/rainbowkit";
import { arcTestnet } from "../lib/chains";

function truncate(addr: string) {
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

export default function WalletButton() {
  const { address, isConnected, chainId } = useAccount();
  const { disconnect } = useDisconnect();
  const { switchChain, isPending: isSwitching } = useSwitchChain();
  const { openConnectModal } = useConnectModal();

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const isWrongNetwork = isConnected && chainId !== arcTestnet.id;

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const handleCopy = () => {
    if (!address) return;
    navigator.clipboard.writeText(address);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const explorerUrl = `${arcTestnet.blockExplorers.default.url}/address/${address}`;

  // ── Not connected ──────────────────────────────────────────────────────────
  if (!isConnected) {
    return (
      <button
        className="wallet-btn"
        onClick={openConnectModal}
      >
        <div className="wallet-dot" style={{ background: "var(--muted)" }} />
        Connect Wallet
      </button>
    );
  }

  // ── Wrong network ──────────────────────────────────────────────────────────
  if (isWrongNetwork) {
    return (
      <button
        className="wallet-btn"
        onClick={() => switchChain({ chainId: arcTestnet.id })}
        disabled={isSwitching}
        style={{
          borderColor: "var(--orange)",
          color: "var(--orange)",
          opacity: isSwitching ? 0.6 : 1,
          cursor: isSwitching ? "not-allowed" : "pointer",
        }}
      >
        ⚠ {isSwitching ? "Switching…" : "Wrong Network"}
      </button>
    );
  }

  // ── Connected on Arc Testnet ───────────────────────────────────────────────
  return (
    <div style={{ position: "relative" }} ref={dropdownRef}>
      <button
        className="wallet-btn"
        onClick={() => setDropdownOpen((o) => !o)}
        style={dropdownOpen ? { borderColor: "var(--arc)", background: "rgba(91,106,255,0.08)" } : {}}
      >
        <div className="wallet-dot" />
        {address ? truncate(address) : ""}
      </button>

      {dropdownOpen && (
        <div className="wallet-dropdown">
          <div className="wallet-dropdown-addr">
            {address ? truncate(address) : ""}
          </div>

          <button className="wallet-dropdown-item" onClick={handleCopy}>
            {copied ? "✓ Copied!" : "Copy address"}
          </button>

          <a
            className="wallet-dropdown-item"
            href={explorerUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            View on Explorer ↗
          </a>

          <div className="wallet-dropdown-divider" />

          <button
            className="wallet-dropdown-item wallet-dropdown-disconnect"
            onClick={() => { disconnect(); setDropdownOpen(false); }}
          >
            Disconnect
          </button>
        </div>
      )}
    </div>
  );
}
