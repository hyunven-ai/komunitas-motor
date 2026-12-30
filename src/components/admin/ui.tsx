import * as React from "react";
import { X } from "lucide-react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * Building blocks of the admin panel, in the style of the member portal: thin rules instead of
 * boxes, solid red only for the main action, amber for what needs attention.
 * Coloured borders need "!" because globals.css sets a border colour on every element.
 */

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md font-semibold transition-colors select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-red-600 text-white hover:bg-red-700",
        outline: "border border-white/20! text-white hover:bg-white/5",
        ghost: "text-neutral-300 hover:bg-white/5 hover:text-white",
        destructive: "border border-red-500/50! text-red-300 hover:bg-red-950/60 hover:text-red-200",
      },
      size: {
        default: "min-h-11 px-5 text-sm",
        sm: "min-h-11 px-4 text-sm md:min-h-9 md:px-3",
        icon: "h-11 w-11 md:h-9 md:w-9",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

/** Same look as Button, for links */
export function buttonClass(variant?: ButtonProps["variant"], size?: ButtonProps["size"], className?: string) {
  return cn(buttonVariants({ variant, size }), className);
}

const TONES = {
  default: "text-neutral-300",
  secondary: "text-neutral-400",
  outline: "text-neutral-300",
  success: "text-emerald-400",
  warning: "text-amber-300",
  destructive: "text-red-400",
};

/** A status in words. Colour marks its meaning; there is no pill around it. */
export function Badge({
  variant = "default",
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { variant?: keyof typeof TONES }) {
  return <span className={cn("inline-flex items-center gap-1.5 text-sm font-medium", TONES[variant], className)} {...props} />;
}

/** A part of the page, set off by a rule at the top. */
export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("border-t border-white/15", className)} {...props} />;
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex flex-col gap-1 py-4", className)} {...props} />;
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn("font-display text-lg font-semibold uppercase leading-snug tracking-wide text-white", className)}
      {...props}
    />
  );
}

export function CardDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("text-sm text-neutral-400", className)} {...props} />;
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("pb-6", className)} {...props} />;
}

/** Title of the page, with an optional sentence below it. */
export function PageTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <h2 className="break-words font-display text-3xl font-bold uppercase leading-tight tracking-tight text-white sm:text-4xl">
        {title}
      </h2>
      {children && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-neutral-400">{children}</p>}
    </div>
  );
}

export function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Tutup"
      className="-mr-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-neutral-400 transition-colors hover:bg-white/5 hover:text-white"
    >
      <X aria-hidden="true" className="h-5 w-5" />
    </button>
  );
}

export function NoAccess() {
  return (
    <div className="max-w-xl space-y-3 py-6">
      <PageTitle title="Tidak ada akses">
        Akun Anda tidak punya akses ke halaman ini. Super Admin bisa memberikannya di menu Hak Akses.
      </PageTitle>
    </div>
  );
}
