import { EventEmitter } from "node:events";
import type { Client } from "./clients.js";
import { snapshot, type Metrics } from "./snapshot.js";

export interface MonitorOptions {
  l2: Client;
  l1?: Client;
  intervalMs: number;
}

// Emits "snapshot" on every poll. A failed poll emits "error" but the loop keeps going.
export interface Monitor {
  on(event: "snapshot", listener: (m: Metrics) => void): this;
  on(event: "error", listener: (err: unknown) => void): this;
  emit(event: "snapshot", m: Metrics): boolean;
  emit(event: "error", err: unknown): boolean;
}

export class Monitor extends EventEmitter {
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(private readonly opts: MonitorOptions) {
    super();
  }

  start(): void {
    if (this.running) return;
    this.running = true;

    const tick = async () => {
      try {
        this.emit("snapshot", await snapshot(this.opts.l2, this.opts.l1));
      } catch (err) {
        this.emit("error", err);
      }
    };

    void tick(); // poll immediately, then on the interval
    this.timer = setInterval(() => void tick(), this.opts.intervalMs);
  }

  stop(): void {
    this.running = false;
    if (this.timer) clearInterval(this.timer);
  }
}
