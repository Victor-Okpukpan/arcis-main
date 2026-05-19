import Link from "next/link";
import DashboardStats from "./_components/DashboardStats";
import TokenBalances from "./_components/TokenBalances";
import TxHistory from "./_components/TxHistory";
import TxVolume from "./_components/TxVolume";

export default function Dashboard() {
  return (
    <>
      <div className="page-title fade-up">Dashboard</div>
      <div className="page-sub fade-up">Your stablecoin portfolio on Arc Network</div>

      <DashboardStats />

      <div className="two-col">
        <div className="panel">
          <div className="panel-header">
            <div className="panel-title">Token Balances</div>
            <Link href="/send" className="panel-action">Send →</Link>
          </div>
          <div className="panel-body">
            <TokenBalances showUsd />
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <div className="panel-title">Transaction Volume</div>
          </div>
          <div className="panel-body">
            <TxVolume />
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <div className="panel-title">Recent Transactions</div>
          <Link href="/activity" className="panel-action">View all →</Link>
        </div>
        <TxHistory limit={5} />
      </div>
    </>
  );
}
