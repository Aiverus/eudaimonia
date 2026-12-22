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
import { useLanguage, useTheme } from "@/components/providers/PreferencesProvider";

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
  const { resolvedTheme } = useTheme();
  const { dict } = useLanguage();
  const isLight = resolvedTheme === "light";

  const gridStroke = isLight
    ? "rgba(154, 116, 38, 0.28)"
    : "rgba(201, 162, 75, 0.22)";
  const tickFill = isLight ? "#1E1A16" : "#f2e8d5";
  const baselineColor = isLight ? "#7A7065" : "#a89c8a";
  const radarStroke = isLight ? "#B86B00" : "#f5a623";
  const radarFill = isLight ? "#D4820A" : "#f5a623";
  const radarFillOpacity = isLight ? 0.24 : 0.28;
  const tooltipStyle: React.CSSProperties = isLight
    ? {
        backgroundColor: "#FFFDF9",
        border: "1px solid #DFD5C5",
        borderRadius: "10px",
        color: "#1E1A16",
        fontSize: "12px",
        boxShadow: "0 4px 12px rgba(30, 26, 22, 0.08)",
      }
    : {
        backgroundColor: "#1a1511",
        border: "1px solid rgba(201,162,75,0.35)",
        borderRadius: "10px",
        color: "#f2e8d5",
        fontSize: "12px",
      };

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart cx="50%" cy="50%" outerRadius="72%" data={data}>
          <PolarGrid stroke={gridStroke} />
          <PolarAngleAxis
            dataKey="attribute"
            tick={{ fill: tickFill, fontSize: 12, fontWeight: 500 }}
          />
          <PolarRadiusAxis
            angle={90}
            domain={[0, 100]}
            tick={false}
            axisLine={false}
          />
          {showDay1Overlay && (
            <Radar
              name={dict.charts.day1Baseline}
              dataKey="day1"
              stroke={baselineColor}
              strokeDasharray="4 4"
              fill={baselineColor}
              fillOpacity={0.14}
              strokeWidth={1.5}
              isAnimationActive={false}
            />
          )}
          <Radar
            name={dict.charts.today}
            dataKey="now"
            stroke={radarStroke}
            fill={radarFill}
            fillOpacity={radarFillOpacity}
            strokeWidth={2.2}
            isAnimationActive={false}
          />
          <Tooltip contentStyle={tooltipStyle} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
});
