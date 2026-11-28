import * as React from "react";
import { AlertCircle } from "lucide-react";
import { cn } from "@/lib/cn";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

/** Input teks standar tinggi 40px dengan garis border-control (#8A94A6). */
export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, hasError = false, ...props }, ref) => (
    <input
      ref={ref}
      aria-invalid={hasError || undefined}
      className={cn(
        "h-10 w-full rounded-control bg-card px-3 text-[14px] text-fg placeholder:text-fg-muted-strong",
        "transition-colors disabled:cursor-not-allowed disabled:bg-subtle disabled:opacity-60",
        hasError
          ? "border-[1.5px] border-status-bahaya-fg"
          : "border border-border-control hover:border-fg",
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = "Input";

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, hasError = false, ...props }, ref) => (
    <textarea
      ref={ref}
      aria-invalid={hasError || undefined}
      className={cn(
        "min-h-[96px] w-full rounded-control bg-card px-3 py-2.5 text-[14px] text-fg placeholder:text-fg-muted-strong",
        "transition-colors disabled:cursor-not-allowed disabled:bg-subtle disabled:opacity-60",
        hasError
          ? "border-[1.5px] border-status-bahaya-fg"
          : "border border-border-control hover:border-fg",
        className,
      )}
      {...props}
    />
  ),
);
Textarea.displayName = "Textarea";

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, hasError = false, children, ...props }, ref) => (
    <select
      ref={ref}
      aria-invalid={hasError || undefined}
      className={cn(
        "h-10 w-full rounded-control bg-card px-3 text-[14px] text-fg",
        "transition-colors disabled:cursor-not-allowed disabled:bg-subtle disabled:opacity-60",
        hasError
          ? "border-[1.5px] border-status-bahaya-fg"
          : "border border-border-control hover:border-fg",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  ),
);
Select.displayName = "Select";

export function FormField({
  label,
  htmlFor,
  error,
  hint,
  required,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-[13px] font-medium text-fg">
        {label}
        {required && (
          <span className="ml-0.5 text-status-bahaya-fg" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {error ? (
        <p
          role="alert"
          className="flex items-center gap-1.5 text-[12px] font-medium text-status-bahaya-fg"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p className="text-[12px] text-fg-muted">{hint}</p>
      ) : null}
    </div>
  );
}
