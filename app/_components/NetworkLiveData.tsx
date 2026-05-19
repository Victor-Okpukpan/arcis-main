"use client";

import { useBlockNumber, useGasPrice } from "wagmi";
import { formatGwei } from "viem";

function LiveValue({ value }: { value: string | null }) {
  if (value === null) {
    return (
      <div
        style={{
          height: "28px",
          borderRadius: "6px",
          background: "rgba(255,255,255,0.06)",
          width: "90px",
        }}
      />
    );
  }
  return <div className="stat-value">{value}</div>;
}

export default function NetworkLiveData() {
  const { data: blockNumber } = useBlockNumber({ watch: true });
  const { data: gasPrice } = useGasPrice({ query: { refetchInterval: 5000 } });

  const blockDisplay = blockNumber
    ? new Intl.NumberFormat("en-US").format(Number(blockNumber))
    : null;

  const gasPriceDisplay = gasPrice
    ? `${parseFloat(formatGwei(gasPrice)).toFixed(1)} Gwei`
    : null;

  return (
    <div className="stats-row">
      <div
        className="stat-card"
        style={{ "--card-accent": "var(--green)" } as React.CSSProperties}
      >
        <div className="stat-label">Block Height</div>
        <LiveValue value={blockDisplay} />
        <div className="stat-sub">
          <span className="delta-up">● Live</span>
        </div>
      </div>

      <div
        className="stat-card"
        style={{ "--card-accent": "var(--arc)" } as React.CSSProperties}
      >
        <div className="stat-label">Base Fee</div>
        <LiveValue value={gasPriceDisplay} />
        <div className="stat-sub">paid in USDC</div>
      </div>

      <div
        className="stat-card"
        style={{ "--card-accent": "var(--usdc)" } as React.CSSProperties}
      >
        <div className="stat-label">Avg Block Time</div>
        <div className="stat-value">&lt; 1s</div>
        <div className="stat-sub">sub-second finality</div>
      </div>

      <div
        className="stat-card"
        style={{ "--card-accent": "var(--orange)" } as React.CSSProperties}
      >
        <div className="stat-label">Chain ID</div>
        <div className="stat-value">5042002</div>
        <div className="stat-sub">EVM compatible</div>
      </div>
    </div>
  );
}
