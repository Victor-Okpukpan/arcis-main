"use client";

import { useState } from "react";
import { useAccount, useBalance } from "wagmi";
import { formatUnits } from "viem";
import type { EIP1193Provider, Chain } from "viem";
import { sepolia, baseSepolia, arbitrumSepolia, polygonAmoy, arcTestnet } from "viem/chains";
import { AppKit } from "@circle-fin/app-kit";
import { createViemAdapterFromProvider } from "@circle-fin/adapter-viem-v2";
import { CONTRACTS } from "../lib/constants";
import { useUI } from "../_components/UIProvider";

type ChainId =
  | "Ethereum_Sepolia"
  | "Base_Sepolia"
  | "Arbitrum_Sepolia"
  | "Polygon_Amoy_Testnet"
  | "Arc_Testnet";

const CHAIN_GAS_SYMBOL: Record<ChainId, string> = {
  Ethereum_Sepolia:     "ETH",
  Base_Sepolia:         "ETH",
  Arbitrum_Sepolia:     "ETH",
  Polygon_Amoy_Testnet: "POL",
  Arc_Testnet:          "USDC",
};


// Maps our ChainId strings to viem Chain objects so we can build wallet_addEthereumChain params
const VIEM_CHAIN: Record<ChainId, Chain> = {
  Ethereum_Sepolia:     sepolia,
  Base_Sepolia:         baseSepolia,
  Arbitrum_Sepolia:     arbitrumSepolia,
  Polygon_Amoy_Testnet: polygonAmoy,
  Arc_Testnet:          arcTestnet,
};

// Ensures a chain is registered in the wallet.
// Strategy: try switching first (cheap, no prompt if already known);
// on 4902 (unknown chain) add it, which also switches to it.
// 4001 (user rejected switch) is non-fatal — the chain exists, just user declined the switch.
async function ensureChainAdded(ethereum: EIP1193Provider, chain: ChainId): Promise<void> {
  const c = VIEM_CHAIN[chain];
  const hexId = `0x${c.id.toString(16)}`;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const req = (method: string, params: unknown) => (ethereum as any).request({ method, params });
  try {
    await req("wallet_switchEthereumChain", [{ chainId: hexId }]);
  } catch (err: unknown) {
    const code = (err as { code?: number })?.code;
    if (code === 4902 || code === -32603) {
      await req("wallet_addEthereumChain", [{
        chainId: hexId,
        chainName: c.name,
        nativeCurrency: c.nativeCurrency,
        rpcUrls: c.rpcUrls.default.http,
        blockExplorerUrls: c.blockExplorers ? [c.blockExplorers.default.url] : undefined,
      }]);
    } else if (code !== 4001) {
      throw err;
    }
  }
}

const CHAINS: { id: ChainId; label: string; color: string }[] = [
  { id: "Ethereum_Sepolia",    label: "Ethereum Sepolia",  color: "#627EEA" },
  { id: "Base_Sepolia",        label: "Base Sepolia",       color: "#0052FF" },
  { id: "Arbitrum_Sepolia",    label: "Arbitrum Sepolia",   color: "#28A0F0" },
  { id: "Polygon_Amoy_Testnet",label: "Polygon Amoy",       color: "#8247E5" },
  { id: "Arc_Testnet",         label: "Arc Testnet",        color: "#5B6AFF" },
];

const FROM_CHAINS = CHAINS;
const TO_CHAINS   = [
  CHAINS.find((c) => c.id === "Arc_Testnet")!,
  ...CHAINS.filter((c) => c.id !== "Arc_Testnet"),
];

function chainInfo(id: ChainId) {
  return CHAINS.find((c) => c.id === id)!;
}

export default function Bridge() {
  const { address, isConnected } = useAccount();
  const { openModal, updateModal, closeModal, showToast } = useUI();

  const [fromChain, setFromChain] = useState<ChainId>("Arc_Testnet");
  const [toChain, setToChain]     = useState<ChainId>("Ethereum_Sepolia");
  const [amount, setAmount]       = useState("");
  const [amountError, setAmountError] = useState("");
  const [isBridging, setIsBridging]   = useState(false);

  // USDC balance on Arc Testnet (native, 18 dec) — shown when fromChain is Arc_Testnet
  const { data: nativeBal } = useBalance({ address, query: { enabled: !!address } });
  const arcUsdcBalance = nativeBal ? parseFloat(formatUnits(nativeBal.value, 18)) : null;
  const currentBalance = fromChain === "Arc_Testnet" ? arcUsdcBalance : null;
  const balanceDisplay = currentBalance !== null ? currentBalance.toFixed(2) : null;
  const maxBalanceStr  = currentBalance !== null ? currentBalance.toString() : null;

  const parsedAmount   = parseFloat(amount || "0");
  const isValidAmount  = parsedAmount > 0 && !isNaN(parsedAmount);
  const insufficientBalance = currentBalance !== null && parsedAmount > 0 && parsedAmount > currentBalance;
  const showFeeSection = isValidAmount && !insufficientBalance && !amountError;
  const sameChain      = fromChain === toChain;

  const destGasSymbol = CHAIN_GAS_SYMBOL[toChain];

  const from = chainInfo(fromChain);
  const to   = chainInfo(toChain);

  async function handleBridge() {
    if (!isConnected || !address) return;

    if (!isValidAmount) {
      setAmountError("Amount must be greater than 0");
      return;
    }
    if (sameChain) {
      setAmountError("Source and destination must be different chains");
      return;
    }
    if (fromChain === "Arc_Testnet" && arcUsdcBalance !== null && parsedAmount > arcUsdcBalance) {
      setAmountError("Insufficient USDC balance");
      return;
    }

    const ethereum = (window as Window & { ethereum?: EIP1193Provider }).ethereum;
    if (!ethereum) {
      showToast({ title: "No wallet found", sub: "Please install MetaMask", type: "error" });
      return;
    }

    setIsBridging(true);

    // Register toChain first, then fromChain — wallet ends on fromChain, ready to sign.
    // wallet_addEthereumChain is idempotent; for unknown chains (like Arc Testnet) it
    // prompts the user once to add the network. Without this, the App Kit's internal
    // wallet_switchEthereumChain throws 4902 silently and Zerion side-effects testnet mode.
    try {
      await ensureChainAdded(ethereum, toChain);
      await ensureChainAdded(ethereum, fromChain);
    } catch {
      setIsBridging(false);
      showToast({
        title: "Chain setup cancelled",
        sub: "Add the required networks to your wallet to bridge",
        type: "error",
      });
      return;
    }

    openModal({
      title: `Bridging ${amount} USDC`,
      hash: null,
      status: "broadcasting",
      progress: 20,
    });

    try {
      const adapter = await createViemAdapterFromProvider({ provider: ethereum });
      const kit = new AppKit();

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const result = await kit.bridge({
        from: { adapter, chain: fromChain as any },
        to:   { adapter, chain: toChain   as any },
        amount: parsedAmount.toString(),
      });

      const lastHash = [...(result.steps ?? [])]
        .reverse()
        .find((s) => s.txHash)?.txHash;

      if (result.state === "success") {
        updateModal({ status: "confirmed", progress: 100, hash: lastHash ?? null });
        showToast({
          title: "Bridged!",
          sub: `${amount} USDC · ${from.label} → ${to.label}`,
          type: "success",
        });
      } else {
        updateModal({ status: "failed", progress: 100 });
        showToast({ title: "Bridge failed", sub: "Check ArcScan for details", type: "error" });
      }
    } catch (err) {
      closeModal();
      showToast({
        title: "Bridge rejected",
        sub: err instanceof Error ? err.message.slice(0, 80) : "Unknown error",
        type: "error",
      });
    } finally {
      setIsBridging(false);
    }
  }

  return (
    <>
      <div className="page-title">Bridge Tokens</div>
      <div className="page-sub">Move USDC across blockchains via CCTP &amp; Circle Gateway</div>

      <div className="two-col">
        {/* ── Form panel ── */}
        <div className="panel">
          <div className="panel-header">
            <div className="panel-title">Cross-Chain Transfer</div>
          </div>
          <div className="panel-body">

            {/* Live bridge flow visual */}
            <div className="bridge-flow">
              <div className="chain-box">
                <div className="chain-name" style={{ color: from.color }}>{from.label}</div>
                <div className="chain-sub">FROM CHAIN</div>
              </div>
              <div className="bridge-arrow">
                <div>→</div>
                <div className="bridge-arrow-label">CCTP v2</div>
              </div>
              <div className="chain-box">
                <div className="chain-name" style={{ color: to.color }}>{to.label}</div>
                <div className="chain-sub">TO CHAIN</div>
              </div>
            </div>

            {/* Chain selectors */}
            <div className="amount-row">
              <div className="form-group">
                <label className="form-label" htmlFor="bridge-from">From Chain</label>
                <select
                  className="select-input"
                  id="bridge-from"
                  value={fromChain}
                  onChange={(e) => {
                    setFromChain(e.target.value as ChainId);
                    setAmountError("");
                  }}
                >
                  {FROM_CHAINS.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="bridge-to">To Chain</label>
                <select
                  className="select-input"
                  id="bridge-to"
                  value={toChain}
                  onChange={(e) => {
                    setToChain(e.target.value as ChainId);
                    setAmountError("");
                  }}
                >
                  {TO_CHAINS.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {sameChain && (
              <div className="form-error" style={{ marginBottom: "12px" }}>
                Source and destination must be different chains
              </div>
            )}

            {/* Amount */}
            <div className="form-group">
              <label className="form-label" htmlFor="bridge-amount">
                Amount (USDC)
                {balanceDisplay !== null && (
                  <span style={{ fontWeight: 400, color: "var(--muted)", marginLeft: "6px", fontSize: "11px", textTransform: "none", letterSpacing: "normal" }}>
                    ({balanceDisplay} USDC)
                  </span>
                )}
              </label>
              <div className="input-with-badge">
                <input
                  className={`form-input${amountError ? " error" : ""}`}
                  type="text"
                  inputMode="decimal"
                  id="bridge-amount"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => {
                    const v = e.target.value
                      .replace(/[^0-9.]/g, "")
                      .replace(/(\..*)\./g, "$1");
                    setAmount(v);
                    const n = parseFloat(v || "0");
                    if (currentBalance !== null && n > 0 && n > currentBalance) {
                      setAmountError("Insufficient USDC balance");
                    } else {
                      setAmountError("");
                    }
                  }}
                  style={{ paddingRight: maxBalanceStr !== null ? "105px" : "60px" }}
                />
                <div style={{ position: "absolute", right: "10px", top: "50%", transform: "translateY(-50%)", display: "flex", gap: "4px", alignItems: "center" }}>
                  {maxBalanceStr !== null && (
                    <button
                      type="button"
                      className="max-btn"
                      onClick={() => { setAmount(maxBalanceStr); setAmountError(""); }}
                    >
                      MAX
                    </button>
                  )}
                  <span className="input-badge badge-usdc" style={{ position: "static", transform: "none" }}>USDC</span>
                </div>
              </div>
              {amountError && <div className="form-error">{amountError}</div>}
            </div>

            {/* Fee details — only shown when amount is valid and sufficient */}
            {showFeeSection && (
              <div style={{ marginBottom: "4px" }}>
                <div className="fee-row">
                  <span className="fee-label">Est. time</span>
                  <span className="fee-value">~15–20 seconds</span>
                </div>
                {toChain !== "Arc_Testnet" && (
                  <div style={{ fontSize: "11px", color: "var(--orange)", marginTop: "6px", fontFamily: "var(--font-dm-mono), monospace" }}>
                    ⚠ You need {destGasSymbol} on {to.label} to pay gas when receiving USDC
                  </div>
                )}
              </div>
            )}

            <button
              className="submit-btn btn-primary"
              onClick={handleBridge}
              disabled={isBridging || !isConnected || sameChain}
              style={{
                opacity: isBridging || !isConnected || sameChain ? 0.6 : 1,
                cursor: isBridging ? "wait" : !isConnected || sameChain ? "not-allowed" : "pointer",
                marginTop: showFeeSection ? undefined : "16px",
              }}
            >
              {!isConnected
                ? "Connect wallet to bridge"
                : isBridging
                ? "Bridging…"
                : `Bridge → ${to.label}`}
            </button>
          </div>
        </div>

        {/* ── Supported Networks panel ── */}
        <div className="panel">
          <div className="panel-header">
            <div className="panel-title">Supported Networks</div>
          </div>
          <div className="panel-body">
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "16px" }}>
              {CHAINS.map((c) => (
                <div key={c.id} className="chain-pill">
                  <div className="chain-dot" style={{ background: c.color }} />
                  {c.label.replace(/ (Sepolia|Amoy|Testnet)$/, "")}
                </div>
              ))}
              <div className="chain-pill">
                <div className="chain-dot" style={{ background: "#00FFA3" }} />
                Solana
              </div>
            </div>
            <div className="divider" />
            <div style={{ fontSize: "12px", color: "var(--muted)", marginBottom: "12px" }}>
              CCTP Contract addresses on Arc Testnet:
            </div>
            <div className="info-grid">
              <div className="info-item">
                <div className="info-key">TokenMessengerV2</div>
                <div className="info-val arc">
                  {CONTRACTS.TokenMessengerV2.slice(0, 6)}…{CONTRACTS.TokenMessengerV2.slice(-4)}
                </div>
              </div>
              <div className="info-item">
                <div className="info-key">MessageTransmitterV2</div>
                <div className="info-val arc">
                  {CONTRACTS.MessageTransmitterV2.slice(0, 6)}…{CONTRACTS.MessageTransmitterV2.slice(-4)}
                </div>
              </div>
              <div className="info-item">
                <div className="info-key">GatewayWallet</div>
                <div className="info-val arc">
                  {CONTRACTS.GatewayWallet.slice(0, 6)}…{CONTRACTS.GatewayWallet.slice(-4)}
                </div>
              </div>
              <div className="info-item">
                <div className="info-key">Domain ID</div>
                <div className="info-val green">26</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
