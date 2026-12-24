"use client";

import type { ReactNode } from "react";
import {
  CASE_TYPE_LABEL,
  DEFECT_STATUS_META,
  EXECUTION_STATUS_META,
  PLAN_STATUS_META,
  PRIORITY_META,
  RELEASE_STATUS_META,
  REQUIREMENT_STATUS_META,
  REVIEW_STATUS_META,
  RISK_META,
  SEVERITY_META
} from "@/lib/config";
import type {
  CasePriority,
  CaseType,
  DefectStatus,
  ExecutionStatus,
  PlanStatus,
  Priority,
  ReleaseStatus,
  RequirementStatus,
  ReviewStatus,
  RiskLevel,
  Severity
} from "@/lib/types";
import { cn, percent } from "@/lib/utils";
import { Badge } from "@/components/ui/primitives";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

type Tone = "neutral" | "brand" | "success" | "danger" | "coral" | "amber" | "info" | "violet";

export function PriorityBadge({ value, className }: { value: Priority | CasePriority; className?: string }) {
  const meta = PRIORITY_META[value];
  return <Badge tone={meta.tone as Tone} className={className}>{meta.label}</Badge>;
}

export function RiskBadge({ value }: { value: RiskLevel }) {
  const meta = RISK_META[value];
  return <Badge tone={meta.tone as Tone}>{meta.label}</Badge>;
}

export function RequirementStatusBadge({ value }: { value: RequirementStatus }) {
  const meta = REQUIREMENT_STATUS_META[value];
  return <Badge tone={meta.tone as Tone}>{meta.label}</Badge>;
}

export function ReviewStatusBadge({ value }: { value: ReviewStatus }) {
  const meta = REVIEW_STATUS_META[value];
  return <Badge tone={meta.tone as Tone}>{meta.label}</Badge>;
}

export function PlanStatusBadge({ value }: { value: PlanStatus }) {
  const meta = PLAN_STATUS_META[value];
  return <Badge tone={meta.tone as Tone}>{meta.label}</Badge>;
}

export function ExecutionStatusBadge({ value }: { value: ExecutionStatus }) {
  const meta = EXECUTION_STATUS_META[value];
  return <Badge tone={meta.tone as Tone}>{meta.label}</Badge>;
}

export function SeverityBadge({ value }: { value: Severity }) {
  const meta = SEVERITY_META[value];
  return <Badge tone={meta.tone as Tone}>{meta.label}</Badge>;
}

export function DefectStatusBadge({ value }: { value: DefectStatus }) {
  const meta = DEFECT_STATUS_META[value];
  return <Badge tone={meta.tone as Tone}>{meta.label}</Badge>;
}

export function ReleaseStatusBadge({ value }: { value: ReleaseStatus }) {
  const meta = RELEASE_STATUS_META[value];
  return <Badge tone={meta.tone as Tone}>{meta.label}</Badge>;
}

export function CaseTypeBadge({ value }: { value: CaseType }) {
  return <Badge tone="neutral">{CASE_TYPE_LABEL[value]}</Badge>;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        {eyebrow ? <p className="eyebrow mb-2">{eyebrow}</p> : null}
        <h1 className="page-title">{title}</h1>
        {description ? <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function StatCard({
  label,
  value,
  sublabel,
  icon,
  accent = "brand",
  change,
  changeDirection,
  className
}: {
  label: string;
  value: ReactNode;
  sublabel?: string;
  icon?: ReactNode;
  accent?: "brand" | "coral" | "amber" | "info" | "ink";
  change?: string;
  changeDirection?: "up" | "down" | "flat";
  className?: string;
}) {
  const accentClasses = {
    brand: "bg-brand-soft text-brand-dark",
    coral: "bg-coral-soft text-coral",
    amber: "bg-amber-soft text-amber",
    info: "bg-info-soft text-info",
    ink: "bg-ink/[0.06] text-ink"
  }[accent];
  return (
    <div className={cn("surface-card relative overflow-hidden p-5", className)}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted">{label}</p>
          <div className="mt-2 text-[28px] font-semibold leading-none tracking-[-0.045em] text-ink">{value}</div>
          {sublabel ? <p className="mt-2 text-xs leading-5 text-muted">{sublabel}</p> : null}
        </div>
        {icon ? <div className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl", accentClasses)}>{icon}</div> : null}
      </div>
      {change ? (
        <div className="mt-3 flex items-center gap-1 text-[11px] font-semibold text-muted">
          {changeDirection === "up" ? (
            <ArrowUpRight className="h-3.5 w-3.5 text-[#278262]" />
          ) : changeDirection === "down" ? (
            <ArrowDownRight className="h-3.5 w-3.5 text-danger" />
          ) : (
            <Minus className="h-3.5 w-3.5" />
          )}
          {change}
        </div>
      ) : null}
    </div>
  );
}

export function MetricRing({
  value,
  label,
  size = 92,
  stroke = 8,
  tone = "#0d6b60"
}: {
  value: number;
  label: string;
  size?: number;
  stroke?: number;
  tone?: string;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - Math.max(0, Math.min(100, value)) / 100);
  return (
    <div className="inline-flex flex-col items-center gap-1.5">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(23,35,31,.08)"
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={tone}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-[stroke-dashoffset] duration-700"
          />
        </svg>
        <span className="absolute inset-0 grid place-items-center text-base font-semibold tracking-[-0.03em] text-ink">
          {percent(value)}
        </span>
      </div>
      <span className="text-[11px] font-medium text-muted">{label}</span>
    </div>
  );
}

export function Avatar({
  name,
  initials,
  color = "#0d6b60",
  size = "md",
  className
}: {
  name?: string;
  initials: string;
  color?: string;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}) {
  const sizes = {
    xs: "h-5 w-5 text-[8px]",
    sm: "h-7 w-7 text-[10px]",
    md: "h-9 w-9 text-xs",
    lg: "h-11 w-11 text-sm"
  }[size];
  return (
    <span
      title={name}
      className={cn("inline-grid shrink-0 place-items-center rounded-full font-bold text-white ring-2 ring-white", sizes, className)}
      style={{ backgroundColor: color }}
    >
      {initials}
    </span>
  );
}
