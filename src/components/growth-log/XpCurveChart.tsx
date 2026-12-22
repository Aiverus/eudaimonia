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
import { useLanguage, useTheme } from "@/components/providers/PreferencesProvider";

export const XpCurveChart = React.memo(function XpCurveChart({
  data,
}: {
  data: XpSeriesPoint[];
}) {
  const { resolvedTheme } = useTheme();
  const { dict } = useLanguage();
  const isLight = resolvedTheme === "light";

  const gainStroke = isLight ? "#B86B00" : "#f5a623";
  const gainFillStop = isLight ? "#D4820A" : "#f5a623";
  const decayStroke = isLight ? "#B8422C" : "#c84b31";
  const gridStroke = isLight
    ? "rgba(154, 116, 38, 0.18)"
    : "rgba(201, 162, 75, 0.1)";
  const tickFill = isLight ? "#5F564C" : "#a89c8a";
  const axisStroke = isLight
    ? "rgba(154, 116, 38, 0.28)"
    : "rgba(201, 162, 75, 0.2)";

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
        backgroundColor: "#191410",
        border: "1px solid rgba(201,162,75,0.35)",
        borderRadius: "10px",
        color: "#f2e8d5",
        fontSize: "12px",
      };

  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="xpGainFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={gainFillStop} stopOpacity={isLight ? 0.32 : 0.42} />
              <stop offset="95%" stopColor={gainFillStop} stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="xpDecayFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={decayStroke} stopOpacity={isLight ? 0.3 : 0.45} />
              <stop offset="95%" stopColor={decayStroke} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={gridStroke} strokeDasharray="3 3" />
          <XAxis
            dataKey="label"
            tick={{ fill: tickFill, fontSize: 11 }}
            axisLine={{ stroke: axisStroke }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: tickFill, fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip contentStyle={tooltipStyle} />
          <Area
            type="monotone"
            dataKey="xpEarned"
            name={dict.charts.xpEarned}
            stroke={gainStroke}
            strokeWidth={2}
            fill="url(#xpGainFill)"
            isAnimationActive={false}
          />
          <Area
            type="monotone"
            dataKey="xpDecayed"
            name={dict.charts.xpDecayed}
            stroke={decayStroke}
            strokeWidth={2}
            fill="url(#xpDecayFill)"
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
});
