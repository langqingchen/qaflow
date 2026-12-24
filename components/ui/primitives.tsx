"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import {
  forwardRef,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes
} from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-all disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary: "bg-brand text-white shadow-[0_7px_18px_rgba(13,107,96,.2)] hover:bg-brand-dark hover:-translate-y-0.5 active:translate-y-0",
        secondary: "border border-ink/12 bg-surface text-ink shadow-sm hover:border-ink/25 hover:bg-white",
        outline: "border border-brand/30 bg-transparent text-brand-dark hover:bg-brand-soft/65",
        ghost: "text-muted hover:bg-ink/5 hover:text-ink",
        danger: "bg-danger text-white shadow-sm hover:bg-[#aa3e3e]",
        "danger-soft": "bg-danger-soft text-danger hover:bg-[#f7d9d7]",
        coral: "bg-coral text-white shadow-[0_7px_18px_rgba(232,111,81,.2)] hover:bg-[#d85f43]"
      },
      size: {
        xs: "h-7 rounded-lg px-2.5 text-xs",
        sm: "h-8 rounded-lg px-3 text-xs",
        md: "h-10 px-4",
        lg: "h-12 rounded-2xl px-5 text-[15px]",
        icon: "h-9 w-9 p-0",
        "icon-sm": "h-7 w-7 rounded-lg p-0"
      }
    },
    defaultVariants: {
      variant: "primary",
      size: "md"
    }
  }
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
);
Button.displayName = "Button";

const badgeVariants = cva(
  "inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold leading-5",
  {
    variants: {
      tone: {
        neutral: "border-ink/10 bg-ink/[0.045] text-muted",
        brand: "border-brand/15 bg-brand-soft text-brand-dark",
        success: "border-[#25825f]/15 bg-[#e8f5ef] text-[#17694b]",
        danger: "border-danger/15 bg-danger-soft text-danger",
        coral: "border-coral/15 bg-coral-soft text-[#b84f36]",
        amber: "border-amber/20 bg-amber-soft text-[#8d601d]",
        info: "border-info/15 bg-info-soft text-[#365f8e]",
        violet: "border-[#775eae]/15 bg-[#f0ebf9] text-[#654b98]"
      }
    },
    defaultVariants: {
      tone: "neutral"
    }
  }
);

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input ref={ref} className={cn("input-base", className)} {...props} />
  )
);
Input.displayName = "Input";

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea ref={ref} className={cn("textarea-base", className)} {...props} />
  )
);
Textarea.displayName = "Textarea";

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, ...props }, ref) => (
    <select ref={ref} className={cn("select-base", className)} {...props} />
  )
);
Select.displayName = "Select";

export function Field({
  label,
  hint,
  required,
  children,
  className
}: {
  label: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block space-y-1.5", className)}>
      <span className="flex items-center gap-1 text-xs font-semibold text-ink">
        {label}
        {required ? <span className="text-coral">*</span> : null}
      </span>
      {children}
      {hint ? <span className="block text-[11px] leading-4 text-muted">{hint}</span> : null}
    </label>
  );
}

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  width = "max-w-2xl"
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/35 backdrop-blur-[3px] data-[state=closed]:animate-out data-[state=open]:animate-in" />
        <DialogPrimitive.Content
          className={cn(
            "fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-3xl border border-white/70 bg-surface shadow-[0_30px_90px_rgba(23,35,31,.25)] outline-none",
            width
          )}
        >
          <div className="flex items-start justify-between gap-4 border-b border-line/75 px-6 py-5">
            <div className="min-w-0">
              <DialogPrimitive.Title className="text-lg font-semibold tracking-[-0.02em] text-ink">
                {title}
              </DialogPrimitive.Title>
              {description ? (
                <DialogPrimitive.Description className="mt-1 text-sm leading-6 text-muted">
                  {description}
                </DialogPrimitive.Description>
              ) : null}
            </div>
            <DialogPrimitive.Close asChild>
              <Button variant="ghost" size="icon-sm" aria-label="关闭弹窗">
                <X className="h-4 w-4" />
              </Button>
            </DialogPrimitive.Close>
          </div>
          <div className="max-h-[calc(90vh-145px)] overflow-y-auto px-6 py-5">{children}</div>
          {footer ? (
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line/75 bg-canvas/60 px-6 py-4">
              {footer}
            </div>
          ) : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function Progress({
  value,
  className,
  tone = "brand"
}: {
  value: number;
  className?: string;
  tone?: "brand" | "coral" | "amber" | "danger" | "info";
}) {
  const color = {
    brand: "bg-brand",
    coral: "bg-coral",
    amber: "bg-amber",
    danger: "bg-danger",
    info: "bg-info"
  }[tone];
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value)}
      className={cn("h-1.5 overflow-hidden rounded-full bg-ink/[0.07]", className)}
    >
      <div
        className={cn("h-full rounded-full transition-[width] duration-500", color)}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex min-h-56 flex-col items-center justify-center px-6 py-10 text-center">
      {icon ? (
        <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-brand-soft text-brand">
          {icon}
        </div>
      ) : null}
      <h3 className="font-semibold text-ink">{title}</h3>
      {description ? <p className="mt-1 max-w-md text-sm leading-6 text-muted">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function Separator({ className }: { className?: string }) {
  return <div className={cn("h-px bg-line/80", className)} />;
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent",
        className
      )}
      aria-hidden="true"
    />
  );
}
