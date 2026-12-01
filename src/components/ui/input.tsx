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
        "h-11 w-full rounded-control bg-card px-3 text-[16px] text-fg placeholder:text-fg-muted-strong md:h-10 md:text-[14px]",
        "transition-colors duration-[var(--duration-cepat)] disabled:cursor-not-allowed disabled:bg-subtle disabled:opacity-60",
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
        "min-h-[96px] w-full rounded-control bg-card px-3 py-2.5 text-[16px] text-fg placeholder:text-fg-muted-strong md:text-[14px]",
        "transition-colors duration-[var(--duration-cepat)] disabled:cursor-not-allowed disabled:bg-subtle disabled:opacity-60",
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
  // Tautkan pesan error/hint ke kontrol agar dibacakan screen reader.
  const idKeterangan = error || hint ? `${htmlFor}-keterangan` : undefined;
  const kontrol =
    idKeterangan && React.isValidElement<{ "aria-describedby"?: string }>(children)
      ? React.cloneElement(children, { "aria-describedby": idKeterangan })
      : children;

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
      {kontrol}
      {error ? (
        <p
          id={idKeterangan}
          role="alert"
          className="flex items-center gap-1.5 text-[12px] font-medium text-status-bahaya-fg"
        >
          <AlertCircle
            className="h-3.5 w-3.5 shrink-0"
            strokeWidth={2}
            aria-hidden="true"
          />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p id={idKeterangan} className="text-[12px] text-fg-muted">{hint}</p>
      ) : null}
    </div>
  );
}
