"use client";

import { useState, useEffect, useCallback } from "react";
import { useAccount } from "wagmi";
import { isAddress } from "viem";
import type { EIP1193Provider } from "viem";
import { AppKit } from "@circle-fin/app-kit";
import { createViemAdapterFromProvider } from "@circle-fin/adapter-viem-v2";
import { useUI } from "../_components/UIProvider";

const CHAIN_META: Record<string, { label: string; color: string }> = {
  Arc_Testnet:          { label: "Arc Testnet",      color: "#5B6AFF" },
  Ethereum_Sepolia:     { label: "Ethereum Sepolia",  color: "#627EEA" },
  Base_Sepolia:         { label: "Base Sepolia",      color: "#0052FF" },
  Arbitrum_Sepolia:     { label: "Arbitrum Sepolia",  color: "#28A0F0" },
  Polygon_Amoy_Testnet: { label: "Polygon Amoy",      color: "#8247E5" },
};

// Display order for the chain breakdown
const CHAIN_ORDER = [
  "Arc_Testnet",
  "Ethereum_Sepolia",
  "Base_Sepolia",
  "Arbitrum_Sepolia",
  "Polygon_Amoy_Testnet",
];

type DepositChainId = keyof typeof CHAIN_META;

interface ChainBalance { chain: string; confirmedBalance: string }

function fmt(val: string | null | undefined): string {
  if (!val) return "—";
  const n = parseFloat(val);
  return isNaN(n) ? "—" : n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function Unified() {
  const { address, isConnected } = useAccount();
  const { openModal, updateModal, closeModal, showToast } = useUI();

  const [ubTotal, setUbTotal]         = useState<string | null>(null);
  const [ubBreakdown, setUbBreakdown] = useState<ChainBalance[]>([]);
  const [ubLoading, setUbLoading]     = useState(false);

  const [depositChain, setDepositChain]   = useState<DepositChainId>("Ethereum_Sepolia");
  const [depositAmount, setDepositAmount] = useState("");
  const [depositError, setDepositError]   = useState("");
  const [isDepositing, setIsDepositing]   = useState(false);

  const [spendTo, setSpendTo]               = useState("");
  const [spendAmount, setSpendAmount]       = useState("");
  const [spendToError, setSpendToError]     = useState("");
  const [spendAmountError, setSpendAmountError] = useState("");
  const [isSpending, setIsSpending]         = useState(false);

  const isValidSpendTo  = isAddress(spendTo);
  const ubTotalFloat    = ubTotal !== null ? parseFloat(ubTotal) : null;

  const loadBalances = useCallback(async () => {
    if (!address) return;
    setUbLoading(true);
    try {
      const kit = new AppKit();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const result = await kit.unifiedBalance.getBalances({ token: "USDC", sources: { account: address } as any });
      setUbTotal(result.totalConfirmedBalance);
      setUbBreakdown(result.breakdown.flatMap((b) => b.breakdown));
    } catch {
      setUbTotal(null);
      setUbBreakdown([]);
    } finally {
      setUbLoading(false);
    }
  }, [address]);

  useEffect(() => { loadBalances(); }, [loadBalances]);

  async function handleDeposit() {
    if (!isConnected || !address) return;
    const n = parseFloat(depositAmount || "0");
    if (n <= 0 || isNaN(n)) { setDepositError("Amount must be greater than 0"); return; }

    const ethereum = (window as Window & { ethereum?: EIP1193Provider }).ethereum;
    if (!ethereum) {
      showToast({ title: "No wallet found", sub: "Please install MetaMask", type: "error" });
      return;
    }

    setIsDepositing(true);
    openModal({ title: `Depositing ${depositAmount} USDC`, hash: null, status: "broadcasting", progress: 25 });

    try {
      const adapter = await createViemAdapterFromProvider({ provider: ethereum });
      const kit = new AppKit();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const result = await kit.unifiedBalance.deposit({ from: { adapter, chain: depositChain as any }, amount: n.toString(), token: "USDC" });
      updateModal({ status: "confirmed", progress: 100, hash: result.txHash });
      showToast({ title: "Deposited!", sub: `${depositAmount} USDC from ${CHAIN_META[depositChain]?.label}`, type: "success" });
      setDepositAmount("");
      loadBalances();
    } catch (err) {
      closeModal();
      showToast({ title: "Deposit failed", sub: err instanceof Error ? err.message.slice(0, 80) : "Unknown error", type: "error" });
    } finally {
      setIsDepositing(false);
    }
  }

  async function handleSpend() {
    if (!isConnected || !address) return;

    let ok = true;
    if (!spendTo) { setSpendToError("Recipient address is required"); ok = false; }
    else if (!isAddress(spendTo)) { setSpendToError("Invalid address — must be 0x… (42 hex characters)"); ok = false; }
    else { setSpendToError(""); }

    const n = parseFloat(spendAmount || "0");
    if (n <= 0 || isNaN(n)) { setSpendAmountError("Amount must be greater than 0"); ok = false; }
    else if (ubTotalFloat !== null && n > ubTotalFloat) { setSpendAmountError("Exceeds unified balance"); ok = false; }
    else { setSpendAmountError(""); }

    if (!ok) return;

    const ethereum = (window as Window & { ethereum?: EIP1193Provider }).ethereum;
    if (!ethereum) {
      showToast({ title: "No wallet found", sub: "Please install MetaMask", type: "error" });
      return;
    }

    setIsSpending(true);
    openModal({ title: `Spending ${spendAmount} USDC on Arc`, hash: null, status: "broadcasting", progress: 25 });

    try {
      const adapter = await createViemAdapterFromProvider({ provider: ethereum });
      const kit = new AppKit();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const result = await kit.unifiedBalance.spend({
        from: { adapter } as any,
        to: { adapter, chain: "Arc_Testnet" as any, recipientAddress: spendTo },
        amount: n.toString(),
        token: "USDC",
      });
      updateModal({ status: "confirmed", progress: 100, hash: result.txHash });
      showToast({ title: "Sent!", sub: `${spendAmount} USDC → ${spendTo.slice(0, 6)}…${spendTo.slice(-4)}`, type: "success" });
      setSpendAmount("");
      setSpendTo("");
      loadBalances();
    } catch (err) {
      closeModal();
      showToast({ title: "Spend failed", sub: err instanceof Error ? err.message.slice(0, 80) : "Unknown error", type: "error" });
    } finally {
      setIsSpending(false);
    }
  }

  // Build chain rows in fixed display order, filling zeros for chains not in API result
  const chainRows = CHAIN_ORDER.map((id) => {
    const meta    = CHAIN_META[id];
    const found   = ubBreakdown.find((b) => b.chain === id);
    const balance = ubLoading ? "…" : found ? fmt(found.confirmedBalance) : "0.00";
    return { id, ...meta, balance };
  });

  const spendDisabled = isSpending || !isConnected || !!spendAmountError;

  return (
    <>
      <div className="page-title">Unified Balance</div>
      <div className="page-sub">Chain-abstracted USDC balance across all connected blockchains</div>

      <div className="two-col">
        {/* ── Left: total + chain breakdown ── */}
        <div>
          <div className="ub-total">
            <div className="ub-label">Total Unified Balance</div>
            <div className="ub-amount">
              {ubLoading ? "Loading…" : ubTotal !== null ? `$${fmt(ubTotal)}` : isConnected ? "—" : "Connect wallet"}
            </div>
            <div className="ub-chains">Across {CHAIN_ORDER.length} chains · spendable on Arc</div>
          </div>

          <div className="panel" style={{ marginBottom: "16px" }}>
            <div className="panel-header">
              <div className="panel-title">Chain Breakdown</div>
              <button
                className="panel-action"
                onClick={loadBalances}
                disabled={ubLoading || !address}
                style={{ opacity: ubLoading || !address ? 0.5 : 1, cursor: ubLoading || !address ? "not-allowed" : "pointer" }}
              >
                ↻ Refresh
              </button>
            </div>
            <div className="panel-body">
              {chainRows.map((c) => (
                <div key={c.id} className="balance-item">
                  <div className="balance-left">
                    <div className="chain-dot" style={{ width: "10px", height: "10px", borderRadius: "50%", background: c.color }} />
                    {c.label}
                  </div>
                  <div className="balance-amount">{c.balance} USDC</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Right: deposit + spend ── */}
        <div>
          {/* Deposit */}
          <div className="panel" style={{ marginBottom: "16px" }}>
            <div className="panel-header">
              <div className="panel-title">Deposit to Unified Balance</div>
            </div>
            <div className="panel-body">
              <div className="form-group">
                <label className="form-label" htmlFor="deposit-chain">Source Chain</label>
                <select
                  className="select-input"
                  id="deposit-chain"
                  value={depositChain}
                  onChange={(e) => setDepositChain(e.target.value as DepositChainId)}
                >
                  {CHAIN_ORDER.map((id) => (
                    <option key={id} value={id}>{CHAIN_META[id]?.label}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="deposit-amount">Deposit Amount (USDC)</label>
                <div className="input-with-badge">
                  <input
                    className={`form-input${depositError ? " error" : ""}`}
                    type="text"
                    inputMode="decimal"
                    id="deposit-amount"
                    placeholder="0.00"
                    value={depositAmount}
                    onChange={(e) => {
                      const v = e.target.value.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1");
                      setDepositAmount(v);
                      if (depositError) setDepositError("");
                    }}
                    style={{ paddingRight: "60px" }}
                  />
                  <span className="input-badge badge-usdc">USDC</span>
                </div>
                {depositError && <div className="form-error">{depositError}</div>}
              </div>
              <button
                className="submit-btn btn-primary"
                onClick={handleDeposit}
                disabled={isDepositing || !isConnected}
                style={{ opacity: isDepositing || !isConnected ? 0.6 : 1, cursor: isDepositing ? "wait" : !isConnected ? "not-allowed" : "pointer", marginBottom: "4px" }}
              >
                {!isConnected ? "Connect wallet" : isDepositing ? "Depositing…" : "Deposit →"}
              </button>
            </div>
          </div>

          {/* Spend */}
          <div className="panel">
            <div className="panel-header">
              <div className="panel-title">Spend from Unified Balance</div>
            </div>
            <div className="panel-body">
              <div className="form-group">
                <label className="form-label" htmlFor="spend-to">Recipient (on Arc)</label>
                <input
                  className={["form-input", spendToError ? "error" : isValidSpendTo ? "valid" : ""].filter(Boolean).join(" ")}
                  type="text"
                  id="spend-to"
                  placeholder="0x…"
                  value={spendTo}
                  onChange={(e) => { setSpendTo(e.target.value); if (spendToError) setSpendToError(""); }}
                />
                {spendToError && <div className="form-error">{spendToError}</div>}
                {!spendToError && isValidSpendTo && <div className="form-success">✓ Valid address</div>}
              </div>

              <div className="form-group">
                <div className="label-row">
                  <label className="form-label" htmlFor="spend-amount" style={{ marginBottom: 0 }}>
                    Spend Amount
                    {ubTotalFloat !== null && (
                      <span style={{ fontWeight: 400, color: "var(--muted)", marginLeft: "6px", fontSize: "11px", textTransform: "none", letterSpacing: "normal" }}>
                        ({fmt(ubTotal)} USDC available)
                      </span>
                    )}
                  </label>
                  {ubTotalFloat !== null && ubTotalFloat > 0 && (
                    <button
                      type="button"
                      className="max-btn"
                      onClick={() => { setSpendAmount(ubTotalFloat.toString()); setSpendAmountError(""); }}
                    >
                      MAX
                    </button>
                  )}
                </div>
                <div className="input-with-badge">
                  <input
                    className={`form-input${spendAmountError ? " error" : ""}`}
                    type="text"
                    inputMode="decimal"
                    id="spend-amount"
                    placeholder="0.00"
                    value={spendAmount}
                    onChange={(e) => {
                      const v = e.target.value.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1");
                      setSpendAmount(v);
                      const n = parseFloat(v || "0");
                      if (ubTotalFloat !== null && n > 0 && n > ubTotalFloat) {
                        setSpendAmountError("Exceeds unified balance");
                      } else {
                        setSpendAmountError("");
                      }
                    }}
                    style={{ paddingRight: "60px" }}
                  />
                  <span className="input-badge badge-usdc">USDC</span>
                </div>
                {spendAmountError && <div className="form-error">{spendAmountError}</div>}
              </div>

              <button
                className="submit-btn btn-primary"
                onClick={handleSpend}
                disabled={spendDisabled}
                style={{ opacity: spendDisabled ? 0.6 : 1, cursor: isSpending ? "wait" : spendDisabled ? "not-allowed" : "pointer" }}
              >
                {!isConnected ? "Connect wallet" : isSpending ? "Spending…" : "Spend →"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
