import Image from "next/image";
import WalletButton from "./WalletButton";
import NetworkBadge from "./NetworkBadge";

interface HeaderProps {
  onMenuToggle: () => void;
}

export default function Header({ onMenuToggle }: HeaderProps) {
  return (
    <header>
      <button
        className="menu-toggle"
        onClick={onMenuToggle}
        aria-label="Toggle navigation menu"
      >
        <span></span>
        <span></span>
        <span></span>
      </button>

      <div className="logo">
        <Image
          className="logo-icon"
          src="/arcis2.png"
          alt="Arcis logo"
          width={136}
          height={40}
        />
      </div>

      <div className="header-right">
        <NetworkBadge />
        <WalletButton />
      </div>
    </header>
  );
}
