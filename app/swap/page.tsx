"use client";

import { useState, useEffect } from "react";
import { useAccount, useBalance, useReadContracts } from "wagmi";
import { formatUnits, erc20Abi } from "viem";
import type { EIP1193Provider } from "viem";
import { arcTestnet } from "viem/chains";
import { AppKit } from "@circle-fin/app-kit";
import { createViemAdapterFromProvider } from "@circle-fin/adapter-viem-v2";
import { CONTRACTS } from "../lib/constants";
import { useUI } from "../_components/UIProvider";

type Token = "USDC" | "EURC";

// Swap only runs on Arc Testnet — switch to it (add if needed) before kit.swap().
async function ensureOnArcTestnet(ethereum: EIP1193Provider): Promise<void> {
  const hexId = `0x${arcTestnet.id.toString(16)}`;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const req = (m: string, p: unknown) => (ethereum as any).request({ method: m, params: p });
  try {
    await req("wallet_switchEthereumChain", [{ chainId: hexId }]);
  } catch (err: unknown) {
    const code = (err as { code?: number })?.code;
    if (code === 4902 || code === -32603) {
      await req("wallet_addEthereumChain", [{
        chainId: hexId,
        chainName: arcTestnet.name,
        nativeCurrency: arcTestnet.nativeCurrency,
        rpcUrls: arcTestnet.rpcUrls.default.http,
        blockExplorerUrls: arcTestnet.blockExplorers ? [arcTestnet.blockExplorers.default.url] : undefined,
      }]);
    } else if (code !== 4001) {
      throw err;
    }
  }
}

export default function Swap() {
  const { address, isConnected } = useAccount();
  const { openModal, updateModal, closeModal, showToast } = useUI();

  const [tokenIn, setTokenIn]   = useState<Token>("USDC");
  const [tokenOut, setTokenOut] = useState<Token>("EURC");
  const [amountIn, setAmountIn] = useState("");
  const [estimatedOut, setEstimatedOut] = useState<string | null>(null);
  const [isEstimating, setIsEstimating] = useState(false);
  const [amountError, setAmountError]   = useState("");
  const [isSwapping, setIsSwapping]     = useState(false);

  // Balances
  const { data: usdcBal } = useBalance({ address, query: { enabled: !!address } });
  const { data: eurcData } = useReadContracts({
    contracts: [
      { address: CONTRACTS.EURC, abi: erc20Abi, functionName: "balanceOf", args: [address!] },
    ],
    query: { enabled: !!address },
  });
  const eurcRaw = eurcData?.[0]?.result as bigint | undefined;

  const usdcBalFloat = usdcBal ? parseFloat(formatUnits(usdcBal.value, 18)) : null;
  const eurcBalFloat = eurcRaw !== undefined ? parseFloat(formatUnits(eurcRaw, 6)) : null;
  const currentBalance = tokenIn === "USDC" ? usdcBalFloat : eurcBalFloat;
  const balanceDisplay = currentBalance !== null ? currentBalance.toFixed(2) : null;
  const maxBalanceStr  = currentBalance !== null ? currentBalance.toString() : null;

  const parsedAmountIn = parseFloat(amountIn || "0");
  const isValidAmount  = parsedAmountIn > 0 && !isNaN(parsedAmountIn);
  const kitKey = process.env.NEXT_PUBLIC_KIT_KEY;

  const exchangeRate =
    estimatedOut && isValidAmount
      ? (parseFloat(estimatedOut) / parsedAmountIn).toFixed(4)
      : null;

  // Fetch live FX rate (USD → EUR) — used as fallback when App Kit estimate is unavailable
  async function getFxEstimate(n: number): Promise<string> {
    const res = await fetch("/api/fx-rate");
    const { usdToEur } = await res.json() as { usdToEur: number };
    // USDC ≈ 1 USD, EURC ≈ 1 EUR
    const rate = tokenIn === "USDC" ? usdToEur : 1 / usdToEur;
    return (n * rate).toFixed(4);
  }

  // Live estimate — debounced 500 ms; tries App Kit first, falls back to FX rate
  useEffect(() => {
    const n = parseFloat(amountIn || "0");
    if (n <= 0 || isNaN(n)) {
      setEstimatedOut(null);
      return;
    }
    const timer = setTimeout(async () => {
      setIsEstimating(true);
      try {
        // Try App Kit estimate if kitKey is configured and wallet is connected
        if (kitKey && isConnected) {
          const ethereum = (window as Window & { ethereum?: EIP1193Provider }).ethereum;
          if (ethereum) {
            const adapter = await createViemAdapterFromProvider({ provider: ethereum });
            const kit = new AppKit();
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const estimate = await kit.estimateSwap({
              from: { adapter, chain: "Arc_Testnet" as any },
              tokenIn,
              tokenOut,
              amountIn: n.toString(),
              config: { kitKey },
            });
            setEstimatedOut(estimate.estimatedOutput.amount);
            return;
          }
        }
        // Fallback: live FX rate (USD/EUR from ECB via /api/fx-rate)
        const out = await getFxEstimate(n);
        setEstimatedOut(out);
      } catch {
        // Last resort: still try the FX fallback
        try {
          const out = await getFxEstimate(n);
          setEstimatedOut(out);
        } catch {
          setEstimatedOut(null);
        }
      } finally {
        setIsEstimating(false);
      }
    }, 500);
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [amountIn, tokenIn, tokenOut, isConnected, kitKey]);

  function handleFlip() {
    setTokenIn(tokenOut);
    setTokenOut(tokenIn);
    setEstimatedOut(null);
    setAmountError("");
  }

  async function handleSwap() {
    if (!isConnected || !address) return;
    if (!isValidAmount) {
      setAmountError("Amount must be greater than 0");
      return;
    }
    if (currentBalance !== null && parsedAmountIn > currentBalance) {
      setAmountError("Insufficient balance");
      return;
    }

    const ethereum = (window as Window & { ethereum?: EIP1193Provider }).ethereum;
    if (!ethereum) {
      showToast({ title: "No wallet found", sub: "Please install MetaMask", type: "error" });
      return;
    }

    setIsSwapping(true);

    try {
      await ensureOnArcTestnet(ethereum);
    } catch {
      setIsSwapping(false);
      showToast({
        title: "Chain setup cancelled",
        sub: "Please switch to Arc Testnet to swap",
        type: "error",
      });
      return;
    }

    openModal({
      title: `Swapping ${amountIn} ${tokenIn} → ${tokenOut}`,
      hash: null,
      status: "broadcasting",
      progress: 30,
    });

    try {
      const adapter = await createViemAdapterFromProvider({ provider: ethereum });
      const kit = new AppKit();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const result = await kit.swap({
        from: { adapter, chain: "Arc_Testnet" as any },
        tokenIn,
        tokenOut,
        amountIn: parsedAmountIn.toString(),
        ...(kitKey ? { config: { kitKey } } : {}),
      });

      updateModal({ status: "confirmed", progress: 100, hash: result.txHash });
      showToast({
        title: "Swapped!",
        sub: `${amountIn} ${tokenIn} → ${estimatedOut ?? "?"} ${tokenOut}`,
        type: "success",
      });
    } catch (err) {
      closeModal();
      showToast({
        title: "Swap rejected",
        sub: err instanceof Error ? err.message.slice(0, 80) : "Unknown error",
        type: "error",
      });
    } finally {
      setIsSwapping(false);
    }
  }

  const disabled = isSwapping || !isConnected || !isValidAmount || !!amountError;

  return (
    <>
      <div className="page-title">Swap Tokens</div>
      <div className="page-sub">Exchange USDC ↔ EURC on Arc with transparent pricing</div>

      <div className="two-col">
        {/* ── Swap form ── */}
        <div className="panel">
          <div className="panel-header">
            <div className="panel-title">Token Swap</div>
          </div>
          <div className="panel-body">

            {/* You Pay */}
            <div className="form-group">
              <div className="label-row">
                <label className="form-label" htmlFor="swap-in">
                  You Pay · {tokenIn}
                  {balanceDisplay !== null && (
                    <span style={{ fontWeight: 400, color: "var(--muted)", marginLeft: "6px", fontSize: "11px", textTransform: "none", letterSpacing: "normal" }}>
                      ({balanceDisplay} {tokenIn})
                    </span>
                  )}
                </label>
                {maxBalanceStr !== null && isConnected && (
                  <button
                    type="button"
                    className="max-btn"
                    onClick={() => { setAmountIn(maxBalanceStr); setAmountError(""); }}
                  >
                    MAX
                  </button>
                )}
              </div>
              <div className="input-with-badge">
                <input
                  className={`form-input${amountError ? " error" : ""}`}
                  type="text"
                  inputMode="decimal"
                  id="swap-in"
                  placeholder="0.00"
                  value={amountIn}
                  onChange={(e) => {
                    const v = e.target.value
                      .replace(/[^0-9.]/g, "")
                      .replace(/(\..*)\./g, "$1");
                    setAmountIn(v);
                    const n = parseFloat(v || "0");
                    if (currentBalance !== null && n > 0 && n > currentBalance) {
                      setAmountError("Insufficient balance");
                    } else {
                      setAmountError("");
                    }
                  }}
                  style={{ paddingRight: "60px" }}
                />
                <span className={`input-badge badge-${tokenIn.toLowerCase()}`}>{tokenIn}</span>
              </div>
              {amountError && <div className="form-error">{amountError}</div>}
            </div>

            {/* Flip / rate */}
            <div
              className="swap-rate-display"
              style={{ cursor: "pointer", userSelect: "none" }}
              onClick={handleFlip}
            >
              <span>⇅</span>
              <span className="rate-val">
                {exchangeRate
                  ? `1 ${tokenIn} = ${exchangeRate} ${tokenOut}`
                  : isEstimating
                  ? "Estimating…"
                  : `${tokenIn} → ${tokenOut}`}
              </span>
              <span style={{ fontSize: "10px" }}>(click to flip)</span>
            </div>

            {/* You Receive */}
            <div className="form-group">
              <label className="form-label" htmlFor="swap-out">You Receive · {tokenOut}</label>
              <div className="input-with-badge">
                <input
                  className="form-input"
                  type="text"
                  id="swap-out"
                  placeholder={isEstimating ? "Estimating…" : "0.00"}
                  value={estimatedOut ?? ""}
                  readOnly
                  style={{
                    paddingRight: "60px",
                    color: estimatedOut ? "var(--text)" : "var(--muted)",
                  }}
                />
                <span className={`input-badge badge-${tokenOut.toLowerCase()}`}>{tokenOut}</span>
              </div>
            </div>

            <button
              className="submit-btn btn-primary"
              onClick={handleSwap}
              disabled={disabled}
              style={{
                opacity: disabled ? 0.6 : 1,
                cursor: isSwapping ? "wait" : disabled ? "not-allowed" : "pointer",
                marginTop: "16px",
              }}
            >
              {!isConnected
                ? "Connect wallet to swap"
                : isSwapping
                ? "Swapping…"
                : `Swap ${tokenIn} → ${tokenOut}`}
            </button>
          </div>
        </div>

        {/* ── Exchange Rates ── */}
        <div className="panel">
          <div className="panel-header">
            <div className="panel-title">Exchange Rates</div>
          </div>
          <div className="panel-body">
            <div style={{ display: "grid", gap: "10px" }}>
              <div className="fee-row">
                <span className="fee-label" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span className="token-icon icon-usdc" style={{ width: "24px", height: "24px", fontSize: "8px" }}>USDC</span>
                  USDC → EURC
                </span>
                <span style={{ fontFamily: "var(--font-dm-mono), monospace", fontSize: "13px", color: "var(--text)" }}>
                  {tokenIn === "USDC" && exchangeRate ? `× ${exchangeRate}` : "—"}
                </span>
              </div>
              <div className="fee-row">
                <span className="fee-label" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span className="token-icon icon-eurc" style={{ width: "24px", height: "24px", fontSize: "8px" }}>EURC</span>
                  EURC → USDC
                </span>
                <span style={{ fontFamily: "var(--font-dm-mono), monospace", fontSize: "13px", color: "var(--text)" }}>
                  {tokenIn === "EURC" && exchangeRate ? `× ${exchangeRate}` : "—"}
                </span>
              </div>
            </div>
            <div className="divider" />
            <div style={{ fontSize: "12px", color: "var(--muted)", lineHeight: 1.7 }}>
              Powered by <strong style={{ color: "var(--arc-light)" }}>StableFX</strong> —
              Circle&apos;s enterprise-grade stablecoin FX engine. Uses RFQ
              (Request-for-Quote) execution with onchain settlement via the{" "}
              <code style={{
                fontFamily: "var(--font-dm-mono), monospace",
                fontSize: "10px",
                color: "var(--orange)",
                background: "rgba(245,158,11,0.08)",
                padding: "1px 5px",
                borderRadius: "3px",
              }}>
                FxEscrow
              </code>{" "}
              contract.
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
