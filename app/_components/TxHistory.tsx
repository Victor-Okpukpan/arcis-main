"use client";

import { useEffect, useState } from "react";
import { useAccount } from "wagmi";
import { CONTRACTS, ARC_EXPLORER } from "../lib/constants";

export type TxType = "all" | "send" | "receive" | "bridge" | "swap";

interface ArcScanTx {
  hash: string;
  from: string;
  to: string;
  value: string;
  timeStamp: string;
  isError: string;
  tokenSymbol?: string;
  tokenDecimal?: string;
}

interface NormalisedTx {
  id: string;
  hash: string;
  type: "send" | "receive" | "bridge" | "swap";
  amount: string;
  counterpart: string;
  status: "confirmed" | "failed";
  time: string;
}

const KNOWN: Record<string, "bridge" | "swap"> = {
  [CONTRACTS.TokenMessengerV2.toLowerCase()]: "bridge",
  [CONTRACTS.FxEscrow.toLowerCase()]: "swap",
  [CONTRACTS.GatewayWallet.toLowerCase()]: "bridge",
};

function classify(
  tx: ArcScanTx,
  address: string
): "send" | "receive" | "bridge" | "swap" {
  const toLower = tx.to?.toLowerCase();
  if (KNOWN[toLower]) return KNOWN[toLower];
  if (tx.from?.toLowerCase() === address.toLowerCase()) return "send";
  return "receive";
}

function relativeTime(timestamp: string): string {
  const diff = Date.now() / 1000 - parseInt(timestamp);
  if (diff < 120) return `${Math.round(diff)}s ago`;
  if (diff < 3600) return `${Math.round(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.round(diff / 3600)}h ago`;
  return `${Math.round(diff / 86400)}d ago`;
}

function formatAmount(value: string, decimals = "18", symbol = "USDC"): string {
  const dec = parseInt(decimals);
  const n = parseFloat(value) / Math.pow(10, dec);
  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
  return `${formatted} ${symbol}`;
}

function truncateAddr(addr: string): string {
  if (!addr || addr.length < 10) return addr;
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

function RowSkeleton() {
  return (
    <tr>
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <td key={i}>
          <div
            style={{
              height: "12px",
              borderRadius: "4px",
              background: "rgba(255,255,255,0.05)",
              width: i === 1 ? "80px" : i === 3 ? "100px" : "60px",
            }}
          />
        </td>
      ))}
    </tr>
  );
}

interface Props {
  filter?: TxType;
  limit?: number;
  showTabs?: boolean;
}

export default function TxHistory({
  filter: externalFilter,
  limit,
  showTabs = false,
}: Props) {
  const { address, isConnected } = useAccount();
  const [txs, setTxs] = useState<NormalisedTx[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TxType>("all");

  const currentFilter = externalFilter ?? activeTab;

  useEffect(() => {
    if (!address) return;
    setLoading(true);
    setError(null);

    // Fetch token transfers for all three stablecoins in parallel
    const tokens = [CONTRACTS.USDC, CONTRACTS.EURC, CONTRACTS.USYC];

    Promise.all(
      tokens.map((contractAddr) =>
        fetch(
          `${ARC_EXPLORER}/api?module=account&action=tokentx` +
            `&address=${address}&contractaddress=${contractAddr}` +
            `&sort=desc&page=1&offset=50`
        )
          .then((r) => r.json())
          .then((data) => (Array.isArray(data.result) ? (data.result as ArcScanTx[]) : []))
          .catch(() => [] as ArcScanTx[])
      )
    )
      .then((results) => {
        const raw = results
          .flat()
          .sort((a, b) => parseInt(b.timeStamp) - parseInt(a.timeStamp));

        const normalised: NormalisedTx[] = raw.map((tx) => ({
          id: `${tx.hash}-${tx.tokenSymbol ?? ""}`,
          hash: tx.hash,
          type: classify(tx, address),
          amount: formatAmount(tx.value, tx.tokenDecimal ?? "18", tx.tokenSymbol ?? "USDC"),
          counterpart:
            tx.from?.toLowerCase() === address.toLowerCase()
              ? truncateAddr(tx.to)
              : truncateAddr(tx.from),
          status: tx.isError !== "1" ? "confirmed" : "failed",
          time: relativeTime(tx.timeStamp),
        }));
        setTxs(normalised);
      })
      .catch(() => setError("Could not fetch transactions from ArcScan"))
      .finally(() => setLoading(false));
  }, [address]);

  const tabs: { id: TxType; label: string }[] = [
    { id: "all", label: "All" },
    { id: "send", label: "Send" },
    { id: "receive", label: "Receive" },
    { id: "bridge", label: "Bridge" },
    { id: "swap", label: "Swap" },
  ];

  const visible = txs
    .filter((t) => currentFilter === "all" || t.type === currentFilter)
    .slice(0, limit);

  if (!isConnected) {
    return (
      <div
        style={{
          padding: "32px",
          textAlign: "center",
          color: "var(--muted)",
          fontSize: "13px",
        }}
      >
        Connect your wallet to see transaction history
      </div>
    );
  }

  return (
    <>
      {showTabs && (
        <div className="panel-body" style={{ padding: "16px 20px 0" }}>
          <div className="tabs">
            {tabs.map((t) => (
              <div
                key={t.id}
                className={`tab${activeTab === t.id ? " active" : ""}`}
                onClick={() => setActiveTab(t.id)}
              >
                {t.label}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="scroll-x">
        <table className="tx-table">
          <thead>
            <tr>
              <th>Hash</th>
              <th>Type</th>
              <th>Amount</th>
              <th>From / To</th>
              <th>Status</th>
              <th>Time</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <>
                <RowSkeleton />
                <RowSkeleton />
                <RowSkeleton />
              </>
            )}
            {!loading && error && (
              <tr>
                <td
                  colSpan={6}
                  style={{
                    textAlign: "center",
                    padding: "24px",
                    color: "var(--muted)",
                    fontSize: "12px",
                    fontFamily: "var(--font-dm-mono), monospace",
                  }}
                >
                  {error} ·{" "}
                  <a
                    href={`${ARC_EXPLORER}/address/${address}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: "var(--arc-light)" }}
                  >
                    View on ArcScan ↗
                  </a>
                </td>
              </tr>
            )}
            {!loading && !error && visible.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  style={{
                    textAlign: "center",
                    padding: "24px",
                    color: "var(--muted)",
                    fontSize: "12px",
                  }}
                >
                  No transactions found
                </td>
              </tr>
            )}
            {!loading &&
              !error &&
              visible.map((tx) => (
                <tr key={tx.id}>
                  <td>
                    <a
                      className="tx-hash"
                      href={`${ARC_EXPLORER}/tx/${tx.hash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {truncateAddr(tx.hash)}
                    </a>
                  </td>
                  <td>
                    <span className={`tx-type type-${tx.type}`}>
                      {tx.type.toUpperCase()}
                    </span>
                  </td>
                  <td>
                    <span className="tx-amount">{tx.amount}</span>
                  </td>
                  <td
                    style={{ fontSize: "12px", color: "var(--muted)" }}
                  >
                    {tx.counterpart}
                  </td>
                  <td>
                    <span
                      className={`tx-status status-${tx.status === "failed" ? "pending" : tx.status}`}
                    >
                      <span className="status-dot" />
                      {tx.status === "failed"
                        ? "Failed"
                        : "Confirmed"}
                    </span>
                  </td>
                  <td>
                    <span className="tx-time">{tx.time}</span>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
