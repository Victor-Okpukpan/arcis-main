"use client";

import { useAccount, useBalance, useReadContracts } from "wagmi";
import { erc20Abi, formatUnits } from "viem";
import { CONTRACTS } from "../lib/constants";

function fmt(value: bigint, decimals: number): string {
  const n = parseFloat(formatUnits(value, decimals));
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

function Skeleton() {
  return (
    <div
      style={{
        height: "16px",
        borderRadius: "4px",
        background: "rgba(255,255,255,0.06)",
        width: "80px",
        display: "inline-block",
      }}
    />
  );
}

interface Props {
  showUsd?: boolean;
}

export default function TokenBalances({ showUsd = true }: Props) {
  const { address, isConnected } = useAccount();

  // USDC is the native currency on Arc (18 decimals)
  const { data: usdcBal, isLoading: usdcLoading } = useBalance({
    address,
    query: { enabled: !!address },
  });

  // EURC and USYC are standard ERC-20s (6 decimals each)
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

  const eurcRaw = tokenData?.[0]?.result as bigint | undefined;
  const usycRaw = tokenData?.[1]?.result as bigint | undefined;
  const loading = usdcLoading || tokensLoading;

  const tokens = [
    {
      symbol: "USDC",
      name: "USD Coin",
      addr: "0x3600…0000",
      icon: "icon-usdc",
      amount: usdcBal ? fmt(usdcBal.value, 18) : null,
      usd: usdcBal ? `$${fmt(usdcBal.value, 18)}` : null,
    },
    {
      symbol: "EURC",
      name: "Euro Coin",
      addr: "0x89B5…72a",
      icon: "icon-eurc",
      amount: eurcRaw !== undefined ? fmt(eurcRaw, 6) : null,
      usd: eurcRaw !== undefined ? `~$${fmt((eurcRaw * 109n) / 100n, 6)}` : null,
    },
    {
      symbol: "USYC",
      name: "US Yield Coin",
      addr: "0xe918…86C",
      icon: "icon-usyc",
      amount: usycRaw !== undefined ? fmt(usycRaw, 6) : null,
      usd: usycRaw !== undefined ? `~$${fmt(usycRaw, 6)}` : null,
    },
  ];

  if (!isConnected) {
    return (
      <div
        style={{
          padding: "20px 0",
          textAlign: "center",
          color: "var(--muted)",
          fontSize: "13px",
        }}
      >
        Connect your wallet to see balances
      </div>
    );
  }

  return (
    <>
      {tokens.map((t) => (
        <div className="balance-item" key={t.symbol}>
          <div className="balance-left">
            <div className={`token-icon ${t.icon}`}>{t.symbol}</div>
            <div>
              <div className="token-name">{t.name}</div>
              <div className="token-sub">{t.addr}</div>
            </div>
          </div>
          <div className="balance-right">
            <div className="balance-amount">
              {loading ? <Skeleton /> : (t.amount ?? "—")}
            </div>
            {showUsd && (
              <div className="balance-usd">
                {loading ? null : (t.usd ?? "")}
              </div>
            )}
          </div>
        </div>
      ))}
    </>
  );
}
