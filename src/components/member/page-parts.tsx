import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

/**
 * Building blocks of the member portal: thin rules instead of boxes, red only for actions.
 * Coloured borders need "!" because globals.css sets a border colour on every element.
 */

const button =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-5 text-sm font-semibold text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:pointer-events-none disabled:opacity-50";
export const primaryButton = `${button} bg-red-600 hover:bg-red-700`;
export const secondaryButton = `${button} border border-white/20! hover:bg-white/5`;
export const textLink =
  "inline-flex min-h-11 items-center gap-2 text-sm text-neutral-400 underline-offset-4 hover:text-white hover:underline";

export function Placeholder({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn("block rounded bg-white/[0.07]", className)} />;
}

/** Rows shown while a list loads. */
export function ListPlaceholder({ label, rows = 3 }: { label: string; rows?: number }) {
  return (
    <div role="status" className="divide-y divide-white/10">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="space-y-3 py-6">
          <Placeholder className="h-5 w-3/4 max-w-md" />
          <Placeholder className="h-4 w-1/2 max-w-xs" />
        </div>
      ))}
    </div>
  );
}

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={textLink}>
      <ArrowLeft aria-hidden="true" className="h-4 w-4" />
      {children}
    </Link>
  );
}

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h2 className="break-words font-display text-3xl font-bold uppercase leading-tight tracking-tight text-white sm:text-4xl">
          {title}
        </h2>
        {description && <div className="mt-2 max-w-2xl text-sm leading-relaxed text-neutral-400">{description}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function Section({
  id,
  title,
  href,
  linkLabel,
  children,
}: {
  id?: string;
  title: string;
  href?: string;
  linkLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className={id && "scroll-mt-24"}>
      <div className="flex min-h-11 items-center justify-between gap-4 border-b border-white/15">
        <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-white">{title}</h3>
        {href && (
          <Link href={href} className={cn(textLink, "shrink-0")}>
            {linkLabel}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

export function DateBlock({ value, muted = false }: { value: string; muted?: boolean }) {
  const date = new Date(value);
  const part = (options: Intl.DateTimeFormatOptions) =>
    date.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", ...options });

  return (
    <p className="w-14 shrink-0 text-center sm:w-20">
      <span
        className={cn(
          "block font-display text-5xl font-bold leading-none sm:text-6xl",
          muted ? "text-neutral-500" : "text-white"
        )}
      >
        {part({ day: "numeric" })}
      </span>
      <span
        className={cn(
          "mt-2 block font-display text-sm uppercase tracking-wide sm:text-base",
          muted ? "text-neutral-500" : "text-red-500"
        )}
      >
        {part({ month: "short" })}
      </span>
    </p>
  );
}

const TONES = {
  neutral: "text-neutral-400",
  attention: "text-amber-300",
  good: "text-emerald-400",
  bad: "text-red-400",
};
export type Tone = keyof typeof TONES;

export function StatusText({ tone = "neutral", children }: { tone?: Tone; children: React.ReactNode }) {
  return <span className={cn("text-sm font-medium", TONES[tone])}>{children}</span>;
}

/** The result of something the member did. */
export function Feedback({
  type,
  children,
  onClose,
}: {
  type: "success" | "error";
  children: React.ReactNode;
  onClose?: () => void;
}) {
  return (
    <div
      role={type === "error" ? "alert" : "status"}
      className={cn(
        "flex items-center justify-between gap-4 border-l-2 bg-white/[0.04] px-4 py-2 text-sm text-neutral-100",
        type === "error" ? "border-red-500!" : "border-emerald-500!"
      )}
    >
      <div className="py-1">{children}</div>
      {onClose && (
        <button type="button" onClick={onClose} className={cn(textLink, "shrink-0")}>
          Tutup
        </button>
      )}
    </div>
  );
}

export function Field({
  id,
  label,
  error,
  hint,
  className,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("space-y-2", className)}>
      <label htmlFor={id} className="block text-sm font-medium text-neutral-300">
        {label}
      </label>
      {children}
      {hint && <p className="text-sm text-neutral-400">{hint}</p>}
      {error && <p className="text-sm text-red-400">{error}</p>}
    </div>
  );
}

// The portal theme greys out any field whose class mentions "text-bone-muted", typed text included
const fieldPlaceholder = "placeholder:text-neutral-500";

export function TextInput({ className, ...props }: React.ComponentProps<typeof Input>) {
  return <Input className={cn(fieldPlaceholder, className)} {...props} />;
}

export function TextArea({ className, ...props }: React.ComponentProps<typeof Textarea>) {
  return <Textarea className={cn(fieldPlaceholder, className)} {...props} />;
}
