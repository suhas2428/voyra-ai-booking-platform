import Link from "next/link";
import type { ComponentProps } from "react";

type Variant = "primary" | "ink" | "outline" | "danger" | "quiet";

const BASE = "inline-flex min-h-12 items-center justify-center gap-2 rounded-control px-5 py-2 text-center text-base font-bold leading-tight transition-[transform,opacity,background-color] duration-150 active:scale-[0.97] disabled:opacity-50 disabled:active:scale-100 aria-disabled:opacity-50";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-amber text-ink hover:bg-amber-deep",
  ink: "bg-ink text-paper hover:bg-ink-raised",
  outline: "border-[1.5px] border-current hover:opacity-80",
  danger: "bg-vermilion text-ink hover:opacity-90",
  quiet: "underline decoration-2 underline-offset-4 hover:opacity-80 !px-0",
};

export function buttonClass(variant: Variant = "primary", extra = ""): string {
  return `${BASE} ${VARIANTS[variant]} ${extra}`;
}

interface ButtonProps extends ComponentProps<"button"> { variant?: Variant; busy?: boolean; busyLabel?: string }

export function Button({ variant = "primary", busy = false, busyLabel, className = "", children, disabled, type = "button", ...rest }: ButtonProps) {
  return (
    <button type={type} className={buttonClass(variant, className)} disabled={disabled === true || busy} aria-busy={busy} {...rest}>
      {busy && busyLabel ? busyLabel : children}
    </button>
  );
}

interface LinkButtonProps extends ComponentProps<typeof Link> { variant?: Variant }

export function LinkButton({ variant = "primary", className = "", ...rest }: LinkButtonProps) {
  return <Link className={buttonClass(variant, className)} {...rest} />;
}
