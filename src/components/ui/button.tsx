import * as React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";

export type ButtonVariant = "utama" | "sekunder" | "bahaya" | "ghost";
export type ButtonSize = "sm" | "md" | "lg" | "icon";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  utama:
    "bg-brand text-fg-inverse hover:bg-brand-hover active:bg-brand-dark border border-transparent",
  sekunder:
    "bg-card text-fg border border-border hover:border-border-control hover:bg-subtle active:bg-border",
  bahaya:
    "bg-status-eskalasi-bg text-fg-inverse hover:bg-bahaya-hover active:bg-bahaya-active border border-transparent",
  ghost:
    "bg-transparent text-fg hover:bg-subtle active:bg-border border border-transparent",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-[13px] gap-1.5",
  md: "h-10 px-4 text-[14px] gap-2",
  lg: "h-11 px-5 text-[14px] gap-2",
  icon: "h-10 w-10 p-0 justify-center",
};

/**
 * Tombol dasar ADUHAI sesuai DESIGN.md §3 (md = 40px, target klik >= 32-40px).
 */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "utama",
      size = "md",
      loading = false,
      disabled,
      children,
      type = "button",
      ...props
    },
    ref,
  ) => {
    const isDisabled = disabled || loading;

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        className={cn(
          "inline-flex items-center justify-center rounded-control font-medium transition-[background-color,border-color,color,transform] duration-[var(--duration-cepat)] ease-[var(--ease-out)]",
          "active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
          "cursor-pointer select-none whitespace-nowrap",
          VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          className,
        )}
        {...props}
      >
        {loading && (
          <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
        )}
        {children}
      </button>
    );
  },
);

Button.displayName = "Button";
