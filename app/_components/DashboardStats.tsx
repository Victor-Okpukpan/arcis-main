"use client";

import { useAccount, useBalance, useReadContracts } from "wagmi";
import { erc20Abi, formatUnits } from "viem";
import { CONTRACTS } from "../lib/constants";

function fmt2(value: bigint, decimals: number): string {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(parseFloat(formatUnits(value, decimals)));
}

function StatSkeleton() {
  return (
    <div
      style={{
        height: "28px",
        borderRadius: "6px",
        background: "rgba(255,255,255,0.06)",
        width: "100px",
      }}
    />
  );
}

export default function DashboardStats() {
  const { address, isConnected } = useAccount();

  const { data: usdcBal, isLoading: usdcLoading } = useBalance({
    address,
    query: { enabled: !!address },
  });

  const { data: tokenData, isLoading: tokensLoading } = useReadContracts({
    contracts: [
      {
        address: CONTRACTS.EURC,
        abi: erc20Abi,
        functionName: "balanceOf",
        args: [address!],
      },
      {
        address: CONTRACTS.USYC,
        abi: erc20Abi,
        functionName: "balanceOf",
        args: [address!],
      },
    ],
    query: { enabled: !!address },
  });

  const loading = usdcLoading || tokensLoading;
  const eurcRaw = tokenData?.[0]?.result as bigint | undefined;
  const usycRaw = tokenData?.[1]?.result as bigint | undefined;

  // Total in USD: USDC (1:1) + EURC (×1.09 approx) + USYC (1:1 approx)
  let totalUsd = 0;
  if (usdcBal) totalUsd += parseFloat(formatUnits(usdcBal.value, 18));
  if (eurcRaw !== undefined) totalUsd += parseFloat(formatUnits(eurcRaw, 6)) * 1.09;
  if (usycRaw !== undefined) totalUsd += parseFloat(formatUnits(usycRaw, 6));

  const totalDisplay = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(totalUsd);

  const tokenCount = [usdcBal, eurcRaw, usycRaw].filter(
    (v) => v !== undefined && (typeof v === "object" ? v.value > 0n : v > 0n)
  ).length;

  const stats = [
    {
      label: "Total Balance",
      value: !isConnected ? "—" : loading ? null : totalDisplay,
      sub: isConnected && !loading
        ? `${tokenCount} token${tokenCount !== 1 ? "s" : ""} · USDC + EURC + USYC`
        : "Connect wallet",
      accent: "var(--usdc)",
      subColor: "var(--muted)",
    },
    {
      label: "Gas Token",
      value: "USDC",
      sub: "No ETH required",
      accent: "var(--green)",
      subColor: "var(--green)",
    },
    {
      label: "Base Fee",
      value: "20 Gwei",
      sub: "stable · predictable",
      accent: "var(--arc)",
      subColor: "var(--muted)",
    },
    {
      label: "Finality",
      value: "< 1s",
      sub: "deterministic",
      accent: "var(--orange)",
      subColor: "var(--muted)",
    },
  ];

  return (
    <div className="stats-row">
      {stats.map((s) => (
        <div
          key={s.label}
          className="stat-card fade-up"
          style={{ "--card-accent": s.accent } as React.CSSProperties}
        >
          <div className="stat-label">{s.label}</div>
          <div className="stat-value">
            {s.value === null ? <StatSkeleton /> : s.value}
          </div>
          <div className="stat-sub" style={{ color: s.subColor }}>
            {s.sub}
          </div>
        </div>
      ))}
    </div>
  );
}
