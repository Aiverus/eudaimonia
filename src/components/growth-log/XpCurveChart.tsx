"use client";

import React from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { XpSeriesPoint } from "@/lib/engine";

export const XpCurveChart = React.memo(function XpCurveChart({
  data,
}: {
  data: XpSeriesPoint[];
}) {
  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="xpGainFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#f5a623" stopOpacity={0.42} />
              <stop offset="95%" stopColor="#f5a623" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="xpDecayFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#c84b31" stopOpacity={0.45} />
              <stop offset="95%" stopColor="#c84b31" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(201, 162, 75, 0.1)" strokeDasharray="3 3" />
          <XAxis
            dataKey="label"
            tick={{ fill: "#a89c8a", fontSize: 11 }}
            axisLine={{ stroke: "rgba(201,162,75,0.2)" }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: "#a89c8a", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#191410",
              border: "1px solid rgba(201,162,75,0.35)",
              borderRadius: "10px",
              color: "#f2e8d5",
              fontSize: "12px",
            }}
          />
          <Area
            type="monotone"
            dataKey="xpEarned"
            name="XP Earned"
            stroke="#f5a623"
            strokeWidth={2}
            fill="url(#xpGainFill)"
            isAnimationActive={false}
          />
          <Area
            type="monotone"
            dataKey="xpDecayed"
            name="XP Decayed"
            stroke="#c84b31"
            strokeWidth={2}
            fill="url(#xpDecayFill)"
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
});
