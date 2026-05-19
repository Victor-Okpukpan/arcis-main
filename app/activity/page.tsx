import TxHistory from "../_components/TxHistory";

export default function Activity() {
  return (
    <>
      <div className="page-title">Activity</div>
      <div className="page-sub">Full transaction history on Arc Network</div>

      <div className="panel">
        <div className="panel-header">
          <div className="panel-title">Transactions</div>
        </div>
        <TxHistory showTabs />
      </div>
    </>
  );
}
