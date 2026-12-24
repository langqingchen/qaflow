import Link from "next/link";
import { PRODUCT } from "@/lib/config";
import { cn } from "@/lib/utils";

export function BrandMark({
  className,
  inverse = false
}: {
  className?: string;
  inverse?: boolean;
}) {
  return (
    <span
      className={cn(
        "relative grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-xl",
        inverse ? "bg-white text-brand-dark" : "bg-ink text-white",
        className
      )}
      aria-hidden="true"
    >
      <svg viewBox="0 0 36 36" className="h-full w-full" fill="none">
        <path d="M8 11.5h8.5a4 4 0 0 1 4 4v5a4 4 0 0 0 4 4H29" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="8" cy="11.5" r="3" fill="#e86f51" />
        <circle cx="29" cy="24.5" r="3" fill="currentColor" stroke={inverse ? "#084c45" : "#17231f"} strokeWidth="2" />
        <path d="m17.5 19.2 2.2 2.2 4.3-4.6" stroke="#e86f51" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

export function BrandLogo({
  href = "/",
  inverse = false,
  compact = false,
  className
}: {
  href?: string;
  inverse?: boolean;
  compact?: boolean;
  className?: string;
}) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2.5", className)} aria-label={`${PRODUCT.name} 首页`}>
      <BrandMark inverse={inverse} />
      {!compact ? (
        <span className="leading-none">
          <span className={cn("block text-[17px] font-bold tracking-[-0.04em]", inverse ? "text-white" : "text-ink")}>
            {PRODUCT.name}
          </span>
          <span className={cn("mt-1 block font-mono text-[9px] font-semibold uppercase tracking-[0.19em]", inverse ? "text-white/55" : "text-muted/75")}>
            quality workflow
          </span>
        </span>
      ) : null}
    </Link>
  );
}
