import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Point } from "../types";
import { time } from "../utils";

export function Chart({
  data,
  dataKey,
  color,
  title,
}: {
  data: Point[];
  dataKey: keyof Point;
  color: string;
  title: string;
}) {
  return (
    <div className="chart">
      <h2>{title}</h2>
      <ResponsiveContainer width="100%" height={180}>
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#232a36" vertical={false} />
          <XAxis
            dataKey="ts"
            tickFormatter={time}
            tick={{ fill: "#8b98a9", fontSize: 11 }}
            minTickGap={48}
          />
          <YAxis tick={{ fill: "#8b98a9", fontSize: 11 }} width={46} />
          <Tooltip
            labelFormatter={time}
            contentStyle={{
              background: "#151a23",
              border: "1px solid #232a36",
              borderRadius: 8,
              color: "#e6edf3",
            }}
          />
          <Line
            type="monotone"
            dataKey={dataKey}
            stroke={color}
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
