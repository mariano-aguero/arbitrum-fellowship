import { Chart } from "./components/Chart";
import { Tile } from "./components/Tile";
import { useMetrics } from "./useMetrics";
import { fmt } from "./utils";

export function App() {
  const { points, label, connected } = useMetrics();
  const latest = points.at(-1);

  return (
    <>
      <header>
        <h1>Nitro Chain Monitor</h1>
        <span className={`status ${connected ? "on" : "off"}`}>
          {connected ? `live · ${label}` : "disconnected (is the monitor running?)"}
        </span>
      </header>

      <main>
        <div className="tiles">
          <Tile label="L2 block" value={latest ? fmt(latest.l2Block, 0) : "-"} />
          <Tile
            label="L1 block"
            value={latest ? (latest.l1Block === null ? "n/a" : fmt(latest.l1Block, 0)) : "-"}
          />
          <Tile label="L2 gas price" value={latest ? fmt(latest.gasPriceGwei, 4) : "-"} unit="gwei" />
          <Tile label="L1 base fee" value={latest ? fmt(latest.baseFeeGwei, 4) : "-"} unit="gwei" />
          <Tile label="gas used" value={latest ? fmt(latest.gasUsedMgas, 2) : "-"} unit="Mgas" />
          <Tile
            label="L1 gas / sample tx"
            value={
              latest
                ? latest.l1GasForSampleTx === null
                  ? "n/a"
                  : fmt(latest.l1GasForSampleTx, 0)
                : "-"
            }
            unit="gas"
          />
        </div>

        <Chart data={points} dataKey="gasUsedMgas" color="#38bdf8" title="Gas used per block (Mgas)" />
        <Chart data={points} dataKey="gasPriceGwei" color="#fbbf24" title="L2 gas price (gwei)" />
      </main>
    </>
  );
}
