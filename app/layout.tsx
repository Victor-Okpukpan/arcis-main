import type { Metadata } from "next";
import { DM_Mono, Syne, Instrument_Serif } from "next/font/google";
import { headers } from "next/headers";
import "./globals.css";
import AppShell from "./_components/AppShell";
import Toast from "./_components/Toast";
import TxModal from "./_components/TxModal";
import WalletProvider from "./_components/WalletProvider";
import { UIProvider } from "./_components/UIProvider";

const syne = Syne({
  subsets: ["latin"],
  variable: "--font-syne",
  weight: ["400", "600", "700", "800"],
});

const dmMono = DM_Mono({
  subsets: ["latin"],
  variable: "--font-dm-mono",
  weight: ["300", "400", "500"],
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  variable: "--font-instrument-serif",
  weight: ["400"],
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  title: "Arcis",
  description: "Your stablecoin portfolio on Arc Network",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookie = (await headers()).get("cookie");
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${syne.variable} ${dmMono.variable} ${instrumentSerif.variable}`}
    >
      <body>
        <WalletProvider cookie={cookie}>
          <UIProvider>
            <div className="top-glow" />
            <Toast />
            <TxModal />
            <AppShell>{children}</AppShell>
          </UIProvider>
        </WalletProvider>
      </body>
    </html>
  );
}
