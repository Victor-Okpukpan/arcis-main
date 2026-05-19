"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider, cookieToInitialState } from "wagmi";
import { RainbowKitProvider, darkTheme } from "@rainbow-me/rainbowkit";
import "@rainbow-me/rainbowkit/styles.css";
import { wagmiConfig } from "../lib/wagmi";
import { useState, useEffect } from "react";

const CIRCLE_STABLE = "https://api.circle.com/v1/stablecoinKits";
const PROXY_BASE = "/api/stablecoin";

const rkTheme = darkTheme({
  accentColor: "#5B6AFF",
  accentColorForeground: "#ffffff",
  borderRadius: "medium",
  overlayBlur: "small",
});

export default function WalletProvider({
  children,
  cookie,
}: {
  children: React.ReactNode;
  cookie?: string | null;
}) {
  const [queryClient] = useState(() => new QueryClient());
  const initialState = cookieToInitialState(wagmiConfig, cookie);

  // Redirect Circle stablecoinKits API calls through our server proxy to
  // avoid CORS restrictions when running from localhost in development.
  useEffect(() => {
    const original = window.fetch.bind(window);
    window.fetch = function (input: RequestInfo | URL, init?: RequestInit) {
      const url = input instanceof Request ? input.url : String(input);
      if (url.startsWith(CIRCLE_STABLE)) {
        const proxied = url.replace(CIRCLE_STABLE, PROXY_BASE);
        if (input instanceof Request) {
          return original(new Request(proxied, input), init);
        }
        return original(proxied, init);
      }
      return original(input, init);
    };
    return () => {
      window.fetch = original;
    };
  }, []);

  return (
    <WagmiProvider config={wagmiConfig} initialState={initialState}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider theme={rkTheme}>
          {children}
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
