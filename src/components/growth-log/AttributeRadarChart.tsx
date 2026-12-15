"use client";

import React from "react";
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

export interface RadarDatum {
  attribute: string;
  day1?: number;
  now: number;
}

export const AttributeRadarChart = React.memo(function AttributeRadarChart({
  data,
  showDay1Overlay = false,
  height = 280,
}: {
  data: RadarDatum[];
  showDay1Overlay?: boolean;
  height?: number;
}) {
  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart cx="50%" cy="50%" outerRadius="72%" data={data}>
          <PolarGrid stroke="rgba(201, 162, 75, 0.22)" />
          <PolarAngleAxis
            dataKey="attribute"
            tick={{ fill: "#f2e8d5", fontSize: 12, fontWeight: 500 }}
          />
          <PolarRadiusAxis
            angle={90}
            domain={[0, 100]}
            tick={false}
            axisLine={false}
          />
          {showDay1Overlay && (
            <Radar
              name="Day 1 Baseline"
              dataKey="day1"
              stroke="#a89c8a"
              strokeDasharray="4 4"
              fill="#a89c8a"
              fillOpacity={0.14}
              strokeWidth={1.5}
              isAnimationActive={false}
            />
          )}
          <Radar
            name="Today"
            dataKey="now"
            stroke="#f5a623"
            fill="#f5a623"
            fillOpacity={0.28}
            strokeWidth={2.2}
            isAnimationActive={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#1a1511",
              border: "1px solid rgba(201,162,75,0.35)",
              borderRadius: "10px",
              color: "#f2e8d5",
              fontSize: "12px",
            }}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
});
