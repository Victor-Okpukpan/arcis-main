"use client";

import { useAccount, useChains, useSwitchChain } from "wagmi";

export default function NetworkBadge() {
  const { chainId, isConnected } = useAccount();
  const chains = useChains();
  const { switchChain, isPending } = useSwitchChain();

  // Which chain in wagmi's config are we on right now?
  const currentIndex = chains.findIndex((c) => c.id === chainId);
  const currentChain = currentIndex >= 0 ? chains[currentIndex] : null;

  // Next chain to offer: cycle through the config list.
  // If on an unknown chain, offer the first configured one.
  const nextChain = (() => {
    if (!isConnected) return null;
    if (chains.length <= 1 && currentChain) return null; // only one chain, nowhere to go
    if (currentIndex >= 0) {
      const ni = (currentIndex + 1) % chains.length;
      return chains[ni] ?? null;
    }
    return chains[0] ?? null; // unsupported chain → offer first config chain
  })();

  const displayName = currentChain?.name
    ?? (isConnected && chainId ? `Chain #${chainId}` : (chains[0]?.name ?? "Arc Testnet"));
  const displayId = chainId ?? chains[0]?.id;

  const canSwitch = isConnected && !!nextChain && !isPending;

  // Dot turns orange when connected but on an unsupported / wrong chain
  const dotColor = !isConnected || currentChain
    ? "var(--green)"
    : "var(--orange)";

  return (
    <div
      className="network-badge"
      onClick={() => canSwitch && nextChain && switchChain({ chainId: nextChain.id })}
      title={canSwitch ? `Switch to ${nextChain!.name}` : undefined}
      style={{ cursor: canSwitch ? "pointer" : "default" }}
    >
      <div className="net-dot" style={{ background: dotColor, boxShadow: `0 0 8px ${dotColor}` }} />
      {isPending ? "Switching…" : displayName}
      {displayId !== undefined && (
        <span className="chain-id">#{displayId}</span>
      )}
    </div>
  );
}
