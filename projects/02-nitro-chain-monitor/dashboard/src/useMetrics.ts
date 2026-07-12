import { useEffect, useState } from "react";
import { LIVE_LABEL, startLiveRpc } from "./liveRpc";
import { type MetricsMsg, type Point, toPoint } from "./types";

const MAX_POINTS = 90;

/**
 * Subscribes to the monitor's SSE stream and keeps a rolling window of points.
 * If nothing answers on /events (e.g. a static deploy with no monitor behind
 * it), falls back to polling Arbitrum Sepolia straight from the browser.
 */
export function useMetrics() {
  const [points, setPoints] = useState<Point[]>([]);
  const [label, setLabel] = useState("connecting…");
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    let stopLive: (() => void) | null = null;
    let gotData = false;

    const push = (msg: MetricsMsg) =>
      setPoints((prev) => [...prev, toPoint(msg)].slice(-MAX_POINTS));

    const es = new EventSource("/events");

    es.addEventListener("meta", (e) => {
      const data = JSON.parse((e as MessageEvent).data) as { label: string };
      setLabel(data.label);
    });
    es.onopen = () => setConnected(true);
    es.onmessage = (e) => {
      gotData = true;
      push(JSON.parse(e.data) as MetricsMsg);
    };
    es.onerror = () => {
      if (!gotData && !stopLive) {
        // No monitor behind /events: read the chain directly instead.
        es.close();
        setLabel(LIVE_LABEL);
        stopLive = startLiveRpc((msg) => {
          setConnected(true);
          push(msg);
        });
      } else if (!stopLive) {
        // We had a stream and lost it; EventSource retries on its own.
        setConnected(false);
      }
    };

    return () => {
      es.close();
      stopLive?.();
    };
  }, []);

  return { points, label, connected };
}
