"use client";

import { useEffect, useState } from "react";

export function Countdown({ deadline }: { deadline: bigint }) {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  const remaining = Number(deadline) - now;
  const expired = remaining <= 0;

  useEffect(() => {
    if (expired) return; // stop ticking once the deadline has passed
    const id = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(id);
  }, [expired]);

  if (expired) return <span>deadline passed</span>;

  const d = Math.floor(remaining / 86400);
  const h = Math.floor((remaining % 86400) / 3600);
  const m = Math.floor((remaining % 3600) / 60);
  const s = remaining % 60;
  return (
    <span className="tabular-nums">
      {d > 0 && `${d}d `}
      {h}h {m}m {s}s left
    </span>
  );
}
