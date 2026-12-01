import * as React from "react";
import { cn } from "@/lib/cn";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "welcome" | "subtle";
  klikable?: boolean;
}

/**
 * Kartu dasar ADUHAI: datar putih (radius 12px) atau kartu sambutan
 * bergradasi navy (radius 16px, satu-satunya gradasi di dashboard).
 */
export function Card({
  className,
  variant = "default",
  klikable = false,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        variant === "default" &&
          "rounded-card border border-border bg-card shadow-card",
        variant === "subtle" &&
          "rounded-card border border-border bg-subtle",
        variant === "welcome" &&
          "relative overflow-hidden rounded-large bg-gradient-to-r from-brand-hover via-brand to-brand-dark text-fg-inverse shadow-card",
        klikable &&
          "transition-[transform,box-shadow] duration-[var(--duration-cepat)] ease-[var(--ease-out)] hover:-translate-y-0.5 hover:shadow-md",
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("flex flex-col gap-1 p-5 pb-3", className)}
      {...props}
    />
  );
}

export function CardTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn("text-[16px] font-semibold leading-snug", className)}
      {...props}
    />
  );
}

export function CardDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p className={cn("text-[13px] text-fg-muted", className)} {...props} />
  );
}

export function CardContent({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-5 pt-0", className)} {...props} />;
}

export function CardFooter({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 border-t border-border px-5 py-3.5",
        className,
      )}
      {...props}
    />
  );
}
