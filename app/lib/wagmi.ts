import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { cookieStorage, createStorage } from "wagmi";
import { arcTestnet } from "./chains";

export const wagmiConfig = getDefaultConfig({
  appName: "Arcis",
  projectId: process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID ?? "",
  chains: [arcTestnet],
  storage: createStorage({ storage: cookieStorage }),
  ssr: true,
});
