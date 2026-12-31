import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type ButtonVariant = "primary" | "secondary" | "danger" | "success" | "outline" | "ghost";
type ButtonSize = "sm" | "md" | "lg";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "bg-accent text-ink hover:bg-accent/90 active:bg-accent/85",
  secondary: "bg-solid text-white hover:bg-solid/90 active:bg-solid/85",
  danger: "bg-danger-solid text-white hover:bg-danger-solid/90 active:bg-danger-solid/85",
  success: "bg-success-solid text-white hover:bg-success-solid/90 active:bg-success-solid/85",
  outline: "border-2 border-navy/15 bg-card text-navy hover:bg-navy/5 active:bg-navy/10",
  ghost: "text-navy hover:bg-navy/5 active:bg-navy/10",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-10 px-4 text-sm gap-1.5",
  md: "h-12 px-5 text-base gap-2",
  lg: "h-14 px-6 text-lg gap-2",
};

export function LinkButton({
  variant = "primary",
  size = "md",
  icon,
  fullWidth = true,
  className = "",
  children,
  ...props
}: ComponentProps<typeof Link> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  fullWidth?: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      className={`inline-flex items-center justify-center rounded-full font-semibold transition-all duration-150 active:scale-[0.98] ${SIZE_CLASSES[size]} ${VARIANT_CLASSES[variant]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...props}
    >
      {icon}
      {children}
    </Link>
  );
}
