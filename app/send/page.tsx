"use client";

import { useState } from "react";
import {
  useAccount,
  useBalance,
  useReadContracts,
  useEstimateGas,
  useGasPrice,
} from "wagmi";
import {
  isAddress,
  parseUnits,
  formatUnits,
  erc20Abi,
  encodeFunctionData,
} from "viem";
import type { EIP1193Provider } from "viem";
import { AppKit } from "@circle-fin/app-kit";
import { createViemAdapterFromProvider } from "@circle-fin/adapter-viem-v2";
import { CONTRACTS } from "../lib/constants";
import { useUI } from "../_components/UIProvider";
import TokenBalances from "../_components/TokenBalances";

type Token = "USDC" | "EURC";

function safeParseUnits(value: string, decimals: number): bigint {
  try {
    const n = parseFloat(value);
    if (isNaN(n) || n <= 0) return 0n;
    return parseUnits(n.toString(), decimals);
  } catch {
    return 0n;
  }
}

export default function Send() {
  const { address, isConnected } = useAccount();
  const { openModal, updateModal, closeModal, showToast } = useUI();

  const [to, setTo]         = useState("");
  const [amount, setAmount] = useState("");
  const [token, setToken]   = useState<Token>("USDC");
  const [toError, setToError]         = useState("");
  const [amountError, setAmountError] = useState("");
  const [isSending, setIsSending]     = useState(false);

  const isValidTo     = isAddress(to);
  const parsedAmount  = parseFloat(amount || "0");
  const isValidAmount = parsedAmount > 0 && !isNaN(parsedAmount);
  const showFeeSection = isValidAmount;

  // Balances — wagmi reads for validation and display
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
  const currentBalance = token === "USDC" ? usdcBalFloat : eurcBalFloat;
  const balanceDisplay = currentBalance !== null ? currentBalance.toFixed(2) : null;
  const maxBalanceStr  = currentBalance !== null ? currentBalance.toString() : null;

  // Fee estimation via wagmi (reliable; does not block on wallet interaction)
  const eurcCalldata =
    isValidTo && isValidAmount && token === "EURC"
      ? encodeFunctionData({
          abi: erc20Abi,
          functionName: "transfer",
          args: [to as `0x${string}`, safeParseUnits(amount, 6)],
        })
      : undefined;

  const { data: gasUnits } = useEstimateGas({
    to: token === "USDC"
      ? (to as `0x${string}`)
      : (CONTRACTS.EURC as `0x${string}`),
    value: token === "USDC" && isValidTo && isValidAmount
      ? safeParseUnits(amount, 18)
      : undefined,
    data: eurcCalldata,
    account: address,
    query: { enabled: isValidTo && isValidAmount && isConnected },
  });

  const { data: gasPrice } = useGasPrice({ query: { refetchInterval: 10_000 } });

  const gasFeeDisplay =
    gasUnits && gasPrice
      ? `~${parseFloat(formatUnits(gasUnits * gasPrice, 18)).toFixed(6)} USDC`
      : null;

  function validate(): boolean {
    let ok = true;

    if (!to) {
      setToError("Recipient address is required");
      ok = false;
    } else if (!isAddress(to)) {
      setToError("Invalid address — must be 0x… (42 hex characters)");
      ok = false;
    } else {
      setToError("");
    }

    if (!amount || parsedAmount <= 0) {
      setAmountError("Amount must be greater than 0");
      ok = false;
    } else {
      try {
        const amtBig = token === "USDC"
          ? parseUnits(parsedAmount.toString(), 18)
          : parseUnits(parsedAmount.toString(), 6);
        const bal = token === "USDC" ? usdcBal?.value : eurcRaw;
        if (bal !== undefined && amtBig > bal) {
          setAmountError("Insufficient balance");
          ok = false;
        } else {
          setAmountError("");
        }
      } catch {
        setAmountError("Invalid amount");
        ok = false;
      }
    }

    return ok;
  }

  async function handleSend() {
    if (!validate() || !address) return;

    const ethereum = (window as Window & { ethereum?: EIP1193Provider }).ethereum;
    if (!ethereum) {
      showToast({ title: "No wallet found", sub: "Please install MetaMask", type: "error" });
      return;
    }

    setIsSending(true);
    openModal({ title: `Sending ${amount} ${token}`, hash: null, status: "broadcasting", progress: 30 });

    try {
      const adapter = await createViemAdapterFromProvider({ provider: ethereum });
      const kit = new AppKit();

      const result = await kit.send({
        from: { adapter, chain: "Arc_Testnet" },
        to,
        amount: parsedAmount.toString(),
        token,
      });

      if (result.state === "success") {
        updateModal({ status: "confirmed", progress: 100, hash: result.txHash ?? null });
        showToast({ title: "Sent!", sub: `${amount} ${token} delivered`, type: "success" });
      } else {
        updateModal({ status: "failed", progress: 100 });
        showToast({ title: "Transfer failed", sub: "Check ArcScan for details", type: "error" });
      }
    } catch (err) {
      closeModal();
      showToast({
        title: "Transaction rejected",
        sub: err instanceof Error ? err.message.slice(0, 80) : "Unknown error",
        type: "error",
      });
    } finally {
      setIsSending(false);
    }
  }

  const addressInputClass = [
    "form-input",
    toError ? "error" : isValidTo ? "valid" : "",
  ].filter(Boolean).join(" ");

  return (
    <>
      <div className="page-title">Send Tokens</div>
      <div className="page-sub">Transfer USDC or EURC instantly on Arc Network</div>

      <div className="two-col">
        {/* ── Form ── */}
        <div className="panel">
          <div className="panel-header">
            <div className="panel-title">New Transfer</div>
          </div>
          <div className="panel-body">

            {/* Recipient */}
            <div className="form-group">
              <label className="form-label" htmlFor="send-to">Recipient Address</label>
              <input
                className={addressInputClass}
                type="text"
                id="send-to"
                placeholder="0x…"
                value={to}
                onChange={(e) => {
                  setTo(e.target.value);
                  if (toError) setToError("");
                }}
              />
              {toError && <div className="form-error">{toError}</div>}
              {!toError && isValidTo && (
                <div className="form-success">✓ Valid address</div>
              )}
              {!toError && !isValidTo && to.length > 0 && (
                <div className="form-error">Must be a full 0x… address (42 characters)</div>
              )}
            </div>

            {/* Amount + token — locked until address is valid */}
            <div className="amount-row">
              <div className="form-group">
                <div className="label-row">
                  <label className="form-label" htmlFor="send-amount">
                    Amount
                    {balanceDisplay !== null && (
                      <span style={{ fontWeight: 400, color: "var(--muted)", marginLeft: "6px", fontSize: "11px", textTransform: "none", letterSpacing: "normal" }}>
                        ({balanceDisplay} {token})
                      </span>
                    )}
                  </label>
                  {maxBalanceStr !== null && isValidTo && (
                    <button
                      type="button"
                      className="max-btn"
                      onClick={() => { setAmount(maxBalanceStr); setAmountError(""); }}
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
                    id="send-amount"
                    placeholder="0.00"
                    value={amount}
                    disabled={!isValidTo}
                    onChange={(e) => {
                      const v = e.target.value
                        .replace(/[^0-9.]/g, "")
                        .replace(/(\..*)\./g, "$1");
                      setAmount(v);
                      const n = parseFloat(v || "0");
                      if (currentBalance !== null && n > 0 && n > currentBalance) {
                        setAmountError("Insufficient balance");
                      } else {
                        setAmountError("");
                      }
                    }}
                    style={{ paddingRight: "60px" }}
                  />
                  <span className={`input-badge badge-${token.toLowerCase()}`}>{token}</span>
                </div>
                {amountError && <div className="form-error">{amountError}</div>}
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="send-token">Token</label>
                <select
                  className="select-input"
                  id="send-token"
                  value={token}
                  disabled={!isValidTo}
                  onChange={(e) => { setToken(e.target.value as Token); setAmountError(""); }}
                >
                  <option value="USDC">USDC</option>
                  <option value="EURC">EURC</option>
                </select>
              </div>
            </div>

            {/* Fee + finality — only once amount > 0 */}
            {showFeeSection && (
              <>
                <div className="fee-row">
                  <span className="fee-label">⛽ Estimated gas fee</span>
                  <span className="fee-value">{gasFeeDisplay ?? "Calculating…"}</span>
                </div>
                <div className="fee-row">
                  <span className="fee-label">⚡ Finality</span>
                  <span className="fee-value">Sub-second · deterministic</span>
                </div>
              </>
            )}

            <button
              className="submit-btn btn-primary"
              onClick={handleSend}
              disabled={isSending || !isConnected}
              style={{
                opacity: isSending || !isConnected ? 0.6 : 1,
                cursor: isSending ? "wait" : !isConnected ? "not-allowed" : "pointer",
                marginTop: showFeeSection ? undefined : "16px",
              }}
            >
              {!isConnected ? "Connect wallet to send" : isSending ? "Sending…" : "Send →"}
            </button>
          </div>
        </div>

        {/* ── Balances ── */}
        <div className="panel">
          <div className="panel-header">
            <div className="panel-title">Your Balances</div>
          </div>
          <div className="panel-body">
            <TokenBalances showUsd={false} />
          </div>
        </div>
      </div>
    </>
  );
}
