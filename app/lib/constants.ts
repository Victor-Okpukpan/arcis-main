export const ARC_EXPLORER = "https://testnet.arcscan.app";
export const ARC_RPC = "https://rpc.testnet.arc.network";
export const CCTP_DOMAIN = 26;

export const CONTRACTS = {
  // Native gas token — ERC-20 interface also at this address (6 dec), native uses 18 dec
  USDC: "0x3600000000000000000000000000000000000000" as const,
  EURC: "0x89B50855Aa3bE2F677cD6303Cec089B5F319D72a" as const,
  USYC: "0xe9185F0c5F296Ed1797AaE4238D26CCaBEadb86C" as const,

  // CCTP v2
  TokenMessengerV2: "0x8FE6B999Dc680CcFDD5Bf7EB0974218be2542DAA" as const,
  MessageTransmitterV2: "0xE737e5cEBEEBa77EFE34D4aa090756590b1CE275" as const,
  TokenMinterV2: "0xb43db544E2c27092c107639Ad201b3dEfAbcF192" as const,

  // Gateway
  GatewayWallet: "0x0077777d7EBA4688BDeF3E311b846F25870A19B9" as const,
  GatewayMinter: "0x0022222ABE238Cc2C7Bb1f21003F0a260052475B" as const,

  // StableFX
  FxEscrow: "0x867650F5eAe8df91445971f14d89fd84F0C9a9f8" as const,

  // Utilities
  Permit2: "0x000000000022D473030F116dDEE9F6B43aC78BA3" as const,
  Multicall3: "0xcA11bde05977b3631167028862bE2a173976CA11" as const,
  Memo: "0x9702466268ccF55eAB64cdf484d272Ac08d3b75b" as const,
} as const;

export const TOKEN_DECIMALS: Record<keyof typeof CONTRACTS, number> = {
  USDC: 18, // native balance; ERC-20 interface uses 6
  EURC: 6,
  USYC: 6,
  TokenMessengerV2: 0,
  MessageTransmitterV2: 0,
  TokenMinterV2: 0,
  GatewayWallet: 0,
  GatewayMinter: 0,
  FxEscrow: 0,
  Permit2: 0,
  Multicall3: 0,
  Memo: 0,
};
