"use client";

import { useEffect, useState, useMemo } from "react";
import { useAccount } from "wagmi";
import { CONTRACTS, ARC_EXPLORER } from "../lib/constants";

type Timeframe = "7d" | "30d" | "all" | "custom";

interface RawTx {
  value: string;
  tokenDecimal?: string;
  timeStamp: string;
}

interface Bar {
  label: string;
  amount: number;
  highlight: boolean;
}

const MONTH_NAMES = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const DAY_NAMES   = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];

function dayFloor(ts: number): Date {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d;
}

function toYYYYMM(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function parseAmount(tx: RawTx): number {
  return parseFloat(tx.value) / Math.pow(10, parseInt(tx.tokenDecimal ?? "6"));
}

// Build N daily bars ending today.
function buildDailyBars(txs: RawTx[], days: number): { bars: Bar[]; total: number; prevTotal: number } {
  const today = dayFloor(Date.now());
  const buckets = Array.from({ length: days }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - (days - 1 - i));
    return { date: d, amount: 0 };
  });

  const windowStart = buckets[0].date.getTime();
  const prevWindowStart = windowStart - days * 86_400_000;
  let prevTotal = 0;

  for (const tx of txs) {
    const d = dayFloor(parseInt(tx.timeStamp) * 1000);
    const amount = parseAmount(tx);
    if (d.getTime() >= windowStart) {
      const idx = buckets.findIndex((b) => b.date.getTime() === d.getTime());
      if (idx !== -1) buckets[idx].amount += amount;
    } else if (d.getTime() >= prevWindowStart) {
      prevTotal += amount;
    }
  }

  const bars: Bar[] = buckets.map((b, i) => {
    let label = "";
    if (days === 7) {
      label = i === days - 1 ? "Today" : DAY_NAMES[b.date.getDay()];
    } else {
      // 30D: label every 7 days + last bar
      const fromEnd = days - 1 - i;
      if (fromEnd % 7 === 0) {
        label = i === days - 1 ? "Today" : `${b.date.getMonth() + 1}/${b.date.getDate()}`;
      }
    }
    return { label, amount: b.amount, highlight: i === days - 1 };
  });

  return { bars, total: buckets.reduce((s, b) => s + b.amount, 0), prevTotal };
}

// Build monthly bars. Pass fromYYMM/toYYMM for custom, omit for all-time.
function buildMonthlyBars(
  txs: RawTx[],
  fromYYMM?: string,
  toYYMM?: string,
): { bars: Bar[]; total: number; prevTotal: number } {
  const today = new Date();
  let startY: number, startM: number, endY: number, endM: number;

  if (fromYYMM && toYYMM) {
    [startY, startM] = fromYYMM.split("-").map(Number);
    [endY, endM] = toYYMM.split("-").map(Number);
    startM -= 1;
    endM -= 1;
  } else if (txs.length > 0) {
    const oldest = Math.min(...txs.map((t) => parseInt(t.timeStamp) * 1000));
    const d = new Date(oldest);
    startY = d.getFullYear();
    startM = d.getMonth();
    endY = today.getFullYear();
    endM = today.getMonth();
  } else {
    startY = today.getFullYear();
    startM = Math.max(0, today.getMonth() - 5);
    endY = today.getFullYear();
    endM = today.getMonth();
  }

  const months: { year: number; month: number; amount: number }[] = [];
  let cy = startY, cm = startM;
  while (cy < endY || (cy === endY && cm <= endM)) {
    months.push({ year: cy, month: cm, amount: 0 });
    cm++;
    if (cm > 11) { cm = 0; cy++; }
  }

  for (const tx of txs) {
    const d = new Date(parseInt(tx.timeStamp) * 1000);
    const amount = parseAmount(tx);
    const idx = months.findIndex((m) => m.year === d.getFullYear() && m.month === d.getMonth());
    if (idx !== -1) months[idx].amount += amount;
  }

  // Show label every N months based on range length
  const labelEvery = months.length <= 12 ? 1 : months.length <= 24 ? 2 : 3;

  const bars: Bar[] = months.map((m, i) => {
    let label = "";
    if (i % labelEvery === 0 || i === months.length - 1) {
      const yearSuffix = m.year !== today.getFullYear() ? ` '${String(m.year).slice(2)}` : "";
      label = `${MONTH_NAMES[m.month]}${yearSuffix}`;
    }
    return {
      label,
      amount: m.amount,
      highlight: m.year === today.getFullYear() && m.month === today.getMonth(),
    };
  });

  return { bars, total: months.reduce((s, m) => s + m.amount, 0), prevTotal: 0 };
}

const TABS: { id: Timeframe; label: string }[] = [
  { id: "7d", label: "7D" },
  { id: "30d", label: "30D" },
  { id: "all", label: "All" },
  { id: "custom", label: "Custom" },
];

export default function TxVolume() {
  const { address, isConnected } = useAccount();
  const [timeframe, setTimeframe] = useState<Timeframe>("7d");
  const [customFrom, setCustomFrom] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 3);
    return toYYYYMM(d);
  });
  const [customTo, setCustomTo] = useState(() => toYYYYMM(new Date()));
  const [allTxs, setAllTxs] = useState<RawTx[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!address) { setAllTxs([]); return; }
    setLoading(true);

    async function fetchToken(contractAddr: string): Promise<RawTx[]> {
      const collected: RawTx[] = [];
      for (let page = 1; page <= 20; page++) {
        const url =
          `${ARC_EXPLORER}/api?module=account&action=tokentx` +
          `&address=${address}&contractaddress=${contractAddr}` +
          `&sort=desc&page=${page}&offset=100`;
        const data = await fetch(url).then((r) => r.json());
        const result: RawTx[] = Array.isArray(data.result) ? data.result : [];
        collected.push(...result);
        if (result.length < 100) break;
      }
      return collected;
    }

    async function fetchAll(): Promise<RawTx[]> {
      const results = await Promise.all(
        [CONTRACTS.USDC, CONTRACTS.EURC, CONTRACTS.USYC].map(fetchToken)
      );
      return results.flat().sort((a, b) => parseInt(b.timeStamp) - parseInt(a.timeStamp));
    }

    fetchAll()
      .then(setAllTxs)
      .catch(() => setAllTxs([]))
      .finally(() => setLoading(false));
  }, [address]);

  const { bars, total, prevTotal } = useMemo(() => {
    if (timeframe === "7d")  return buildDailyBars(allTxs, 7);
    if (timeframe === "30d") return buildDailyBars(allTxs, 30);
    if (timeframe === "custom") return buildMonthlyBars(allTxs, customFrom, customTo);
    return buildMonthlyBars(allTxs);
  }, [timeframe, allTxs, customFrom, customTo]);

  const maxAmount = Math.max(...bars.map((b) => b.amount), 1);

  const delta =
    prevTotal > 0
      ? (((total - prevTotal) / prevTotal) * 100).toFixed(1)
      : null;

  const totalDisplay = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(total);

  const subLabel =
    timeframe === "7d"  ? "Total this week" :
    timeframe === "30d" ? "Last 30 days" :
    timeframe === "all" ? "All time" :
    "Custom range";

  if (!isConnected) {
    return (
      <div style={{ color: "var(--muted)", fontSize: "13px", padding: "8px 0" }}>
        Connect wallet to see volume
      </div>
    );
  }

  return (
    <>
      {/* Timeframe tabs */}
      <div className="tabs" style={{ marginBottom: "14px" }}>
        {TABS.map((t) => (
          <div
            key={t.id}
            className={`tab${timeframe === t.id ? " active" : ""}`}
            onClick={() => setTimeframe(t.id)}
          >
            {t.label}
          </div>
        ))}
      </div>

      {/* Custom month range pickers */}
      {timeframe === "custom" && (
        <div style={{ display: "flex", gap: "8px", marginBottom: "14px", alignItems: "center" }}>
          <input
            type="month"
            value={customFrom}
            max={customTo}
            onChange={(e) => setCustomFrom(e.target.value)}
            style={{
              background: "var(--surface2)",
              border: "1px solid var(--border)",
              borderRadius: "6px",
              color: "var(--text)",
              fontSize: "11px",
              padding: "4px 8px",
              fontFamily: "var(--font-dm-mono), monospace",
            }}
          />
          <span style={{ color: "var(--muted)", fontSize: "11px" }}>→</span>
          <input
            type="month"
            value={customTo}
            min={customFrom}
            max={toYYYYMM(new Date())}
            onChange={(e) => setCustomTo(e.target.value)}
            style={{
              background: "var(--surface2)",
              border: "1px solid var(--border)",
              borderRadius: "6px",
              color: "var(--text)",
              fontSize: "11px",
              padding: "4px 8px",
              fontFamily: "var(--font-dm-mono), monospace",
            }}
          />
        </div>
      )}

      {/* Total + delta */}
      {loading ? (
        <div
          style={{
            height: "28px",
            borderRadius: "6px",
            background: "rgba(255,255,255,0.06)",
            width: "120px",
            marginBottom: "4px",
          }}
        />
      ) : (
        <div style={{ fontSize: "24px", fontWeight: 700, letterSpacing: "-1px" }}>
          {totalDisplay}
        </div>
      )}
      <div style={{ fontSize: "12px", color: "var(--muted)", marginBottom: "16px" }}>
        {subLabel}
        {delta !== null && !loading && (
          <>
            {" · "}
            {parseFloat(delta) >= 0 ? (
              <span className="delta-up">▲ {delta}%</span>
            ) : (
              <span className="delta-down">▼ {Math.abs(parseFloat(delta))}%</span>
            )}
            {" vs prior period"}
          </>
        )}
      </div>

      {/* Bars */}
      <div className="mini-chart">
        {loading
          ? Array.from({ length: 7 }, (_, i) => (
              <div
                key={i}
                className="bar"
                style={{ height: "30%", opacity: 0.3, background: "rgba(255,255,255,0.08)" }}
              />
            ))
          : bars.map((b, i) => (
              <div
                key={i}
                className={`bar${b.highlight ? " today" : ""}`}
                style={{ height: `${Math.max((b.amount / maxAmount) * 95, b.amount > 0 ? 8 : 3)}%` }}
                title={`${b.label || ""}: $${b.amount.toFixed(2)}`}
              />
            ))}
      </div>

      {/* Labels aligned to bars */}
      <div
        style={{
          display: "flex",
          fontFamily: "var(--font-dm-mono), monospace",
          fontSize: "9px",
          color: "var(--muted)",
          padding: "0 4px",
          marginTop: "6px",
        }}
      >
        {(loading ? Array.from({ length: 7 }) : bars).map((b, i) => (
          <span key={i} style={{ flex: 1, textAlign: "center", overflow: "hidden" }}>
            {loading ? "" : (b as Bar).label}
          </span>
        ))}
      </div>
    </>
  );
}
