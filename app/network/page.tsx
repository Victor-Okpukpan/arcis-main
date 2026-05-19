import NetworkLiveData from "../_components/NetworkLiveData";
import { CONTRACTS, ARC_EXPLORER, ARC_RPC } from "../lib/constants";

const CONTRACT_REGISTRY = [
  { label: "USDC", addr: CONTRACTS.USDC },
  { label: "EURC", addr: CONTRACTS.EURC },
  { label: "USYC", addr: CONTRACTS.USYC },
  { label: "TokenMessengerV2", addr: CONTRACTS.TokenMessengerV2 },
  { label: "MessageTransmitterV2", addr: CONTRACTS.MessageTransmitterV2 },
  { label: "GatewayWallet", addr: CONTRACTS.GatewayWallet },
  { label: "FxEscrow (StableFX)", addr: CONTRACTS.FxEscrow },
];

export default function Network() {
  return (
    <>
      <div className="page-title">Network</div>
      <div className="page-sub">Arc Testnet status and contract registry</div>

      <NetworkLiveData />

      <div className="two-col">
        <div className="panel">
          <div className="panel-header">
            <div className="panel-title">Network Info</div>
          </div>
          <div className="panel-body">
            <div className="info-grid">
              <div className="info-item">
                <div className="info-key">Network Name</div>
                <div className="info-val">Arc Testnet</div>
              </div>
              <div className="info-item">
                <div className="info-key">Chain ID</div>
                <div className="info-val arc">5042002</div>
              </div>
              <div className="info-item">
                <div className="info-key">Gas Token</div>
                <div className="info-val arc">USDC</div>
              </div>
              <div className="info-item">
                <div className="info-key">EVM Version</div>
                <div className="info-val">Compatible</div>
              </div>
              <div className="info-item">
                <div className="info-key">Finality</div>
                <div className="info-val green">&lt; 1 second</div>
              </div>
              <div className="info-item">
                <div className="info-key">CCTP Domain</div>
                <div className="info-val arc">26</div>
              </div>
              <div className="info-item">
                <div className="info-key">RPC URL</div>
                <div className="info-val" style={{ fontSize: "10px" }}>
                  {ARC_RPC}
                </div>
              </div>
              <div className="info-item">
                <div className="info-key">Explorer</div>
                <div className="info-val arc" style={{ fontSize: "10px" }}>
                  {ARC_EXPLORER}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <div className="panel-title">Contract Registry</div>
          </div>
          <div className="panel-body">
            <div style={{ display: "grid", gap: "10px" }}>
              {CONTRACT_REGISTRY.map(({ label, addr }) => (
                <div
                  key={label}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "8px 0",
                    borderBottom: "1px solid var(--border)",
                  }}
                >
                  <span
                    style={{
                      fontSize: "12px",
                      fontWeight: 600,
                      color: "var(--text)",
                    }}
                  >
                    {label}
                  </span>
                  <span className="contract-addr">
                    {addr.slice(0, 6)}…{addr.slice(-4)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <div className="panel-title">Network Status</div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              fontFamily: "var(--font-dm-mono), monospace",
              fontSize: "11px",
              color: "var(--green)",
            }}
          >
            <div
              className="net-dot"
              style={{ width: "7px", height: "7px" }}
            ></div>
            All systems operational
          </div>
        </div>
        <div className="panel-body">
          <div className="three-col" style={{ marginBottom: 0 }}>
            {[
              { label: "RPC Nodes", value: "12/12", status: "green" },
              { label: "Block Producer", value: "Active", status: "green" },
              { label: "CCTP Attestation", value: "Online", status: "green" },
              { label: "StableFX Oracle", value: "Synced", status: "green" },
              { label: "Bridge Relayer", value: "Active", status: "green" },
              { label: "Gas Estimator", value: "Online", status: "green" },
            ].map(({ label, value, status }) => (
              <div key={label} className="info-item">
                <div className="info-key">{label}</div>
                <div className={`info-val ${status}`}>{value}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
