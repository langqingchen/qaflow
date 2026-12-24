"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

const axisStyle = {
  fontSize: 10,
  fill: "#78837f",
  fontFamily: "Cascadia Code, Consolas, monospace"
};

const tooltipStyle = {
  border: "1px solid #dedbd2",
  borderRadius: 14,
  background: "#fffefa",
  boxShadow: "0 16px 40px rgba(23,35,31,.12)",
  fontSize: 12,
  color: "#17231f"
};

export function ExecutionTrendChart({
  data,
  height = 260
}: {
  data: Array<{
    date: string;
    passed: number;
    failed: number;
    blocked: number;
    executed: number;
    cumulativePassed: number;
    cumulativeFailed: number;
  }>;
  height?: number;
}) {
  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="passedFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0d6b60" stopOpacity={0.28} />
              <stop offset="100%" stopColor="#0d6b60" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="failedFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#e86f51" stopOpacity={0.26} />
              <stop offset="100%" stopColor="#e86f51" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#dedbd2" />
          <XAxis dataKey="date" axisLine={false} tickLine={false} tick={axisStyle} dy={8} />
          <YAxis axisLine={false} tickLine={false} tick={axisStyle} allowDecimals={false} />
          <Tooltip
            contentStyle={tooltipStyle}
            labelStyle={{ color: "#66736e", marginBottom: 4 }}
            formatter={(value, name) => [
              `${value} 条`,
              name === "cumulativePassed" ? "累计通过" : "累计失败"
            ]}
          />
          <Area
            type="monotone"
            dataKey="cumulativePassed"
            stroke="#0d6b60"
            strokeWidth={2.2}
            fill="url(#passedFill)"
            dot={{ r: 2.5, fill: "#fffefa", stroke: "#0d6b60", strokeWidth: 1.7 }}
            activeDot={{ r: 4 }}
          />
          <Area
            type="monotone"
            dataKey="cumulativeFailed"
            stroke="#e86f51"
            strokeWidth={2}
            fill="url(#failedFill)"
            dot={{ r: 2.5, fill: "#fffefa", stroke: "#e86f51", strokeWidth: 1.7 }}
            activeDot={{ r: 4 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DailyResultChart({
  data,
  height = 260
}: {
  data: Array<{ date: string; passed: number; failed: number; blocked: number; executed: number }>;
  height?: number;
}) {
  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#dedbd2" />
          <XAxis dataKey="date" axisLine={false} tickLine={false} tick={axisStyle} dy={8} />
          <YAxis axisLine={false} tickLine={false} tick={axisStyle} allowDecimals={false} />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar dataKey="passed" name="通过" stackId="result" fill="#0d6b60" radius={[0, 0, 0, 0]} maxBarSize={26} />
          <Bar dataKey="failed" name="失败" stackId="result" fill="#e86f51" radius={[0, 0, 0, 0]} maxBarSize={26} />
          <Bar dataKey="blocked" name="阻塞" stackId="result" fill="#c98722" radius={[5, 5, 0, 0]} maxBarSize={26} />
          <Line type="monotone" dataKey="executed" name="当日执行" stroke="#17231f" strokeWidth={1.8} dot={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SeverityBarChart({
  data,
  height = 240
}: {
  data: Array<{ label: string; value: number; active: number; color: string }>;
  height?: number;
}) {
  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 14, left: 4, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 5" horizontal={false} stroke="#dedbd2" />
          <XAxis type="number" axisLine={false} tickLine={false} tick={axisStyle} allowDecimals={false} />
          <YAxis type="category" dataKey="label" axisLine={false} tickLine={false} tick={{ ...axisStyle, fontFamily: "inherit" }} width={42} />
          <Tooltip contentStyle={tooltipStyle} formatter={(value, name) => [`${value} 项`, name === "value" ? "全部缺陷" : "当前活跃"]} />
          <Bar dataKey="value" name="全部缺陷" radius={[0, 6, 6, 0]} maxBarSize={18}>
            {data.map((item) => <Cell key={item.label} fill={item.color} fillOpacity={0.9} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ModuleRiskChart({
  data,
  height = 290
}: {
  data: Array<{ module: string; defects: number; openDefects: number; riskScore: number }>;
  height?: number;
}) {
  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, left: -24, bottom: 20 }}>
          <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#dedbd2" />
          <XAxis dataKey="module" axisLine={false} tickLine={false} tick={{ ...axisStyle, fontFamily: "inherit", fontSize: 10 }} angle={-18} textAnchor="end" height={55} interval={0} />
          <YAxis axisLine={false} tickLine={false} tick={axisStyle} allowDecimals={false} />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar dataKey="defects" name="缺陷总数" fill="#94a49e" radius={[5, 5, 0, 0]} maxBarSize={20} />
          <Bar dataKey="openDefects" name="未关闭" fill="#e86f51" radius={[5, 5, 0, 0]} maxBarSize={20} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function VersionReadinessChart({
  data,
  height = 270
}: {
  data: Array<{ version: string; coverage: number; passRate: number; gateRate: number }>;
  height?: number;
}) {
  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 12, right: 4, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#dedbd2" />
          <XAxis dataKey="version" axisLine={false} tickLine={false} tick={axisStyle} dy={8} />
          <YAxis axisLine={false} tickLine={false} tick={axisStyle} domain={[0, 100]} />
          <Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${Number(value).toFixed(0)}%`, ""]} />
          <Bar dataKey="coverage" name="需求覆盖" fill="#0d6b60" radius={[5, 5, 0, 0]} maxBarSize={22} />
          <Bar dataKey="passRate" name="执行通过率" fill="#4d7dae" radius={[5, 5, 0, 0]} maxBarSize={22} />
          <Bar dataKey="gateRate" name="质量门槛" fill="#e86f51" radius={[5, 5, 0, 0]} maxBarSize={22} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
