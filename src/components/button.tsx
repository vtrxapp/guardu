"use client";

import { useFormStatus } from "react-dom";
import { useEffect, useState } from "react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { ThreeDotLoader } from "./three-dot-loader";

const LOADING_MESSAGE_INTERVAL_MS = 1400;

type ButtonVariant = "primary" | "secondary" | "danger" | "success" | "outline" | "ghost" | "inverse" | "on-color";
type ButtonSize = "sm" | "md" | "lg" | "xl";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "bg-accent text-ink hover:bg-accent/90 active:bg-accent/85 disabled:bg-accent/60",
  secondary: "bg-solid text-white hover:bg-solid/90 active:bg-solid/85 disabled:bg-solid/60",
  danger: "bg-danger-solid text-white hover:bg-danger-solid/90 active:bg-danger-solid/85 disabled:bg-danger-solid/60",
  success: "bg-success-solid text-white hover:bg-success-solid/90 active:bg-success-solid/85 disabled:bg-success-solid/60",
  outline: "border-2 border-navy/15 bg-card text-navy enabled:hover:bg-navy/5 enabled:active:bg-navy/10 disabled:opacity-60",
  ghost: "text-navy enabled:hover:bg-navy/5 enabled:active:bg-navy/10 disabled:opacity-60",
  // For a panel that is itself a solid colour (the gate's lime and red answers).
  inverse: "bg-white text-ink hover:bg-white/90 active:bg-white/85 disabled:bg-white/60",
  "on-color": "border-2 border-current enabled:hover:bg-navy/5 enabled:active:bg-navy/10 disabled:opacity-60",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-10 rounded-full px-4 text-sm gap-1.5",
  md: "h-12 rounded-full px-5 text-base gap-2",
  lg: "h-14 rounded-full px-6 text-lg gap-2",
  // The gate's own size: a pill big enough to hit without looking.
  xl: "h-16 rounded-full px-6 text-lg gap-2.5 split:h-[clamp(3.5rem,9vh,4.5rem)] split:text-xl",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Force the loading state even outside a <form> (e.g. a manual async onClick). */
  loading?: boolean;
  loadingText?: string;
  /** Cycles through these messages (e.g. ["Signing in...", "Almost there..."]) while loading, instead of a single static loadingText. */
  loadingMessages?: string[];
  icon?: ReactNode;
  fullWidth?: boolean;
}

// The one button used everywhere in the app: a pill,
// a built-in loading spinner (automatic inside a <form>, or explicit via
// the `loading` prop for manual async actions), and a small set of
// variants instead of one-off Tailwind classes scattered across pages.
export function Button({
  variant = "primary",
  size = "md",
  loading,
  loadingText,
  loadingMessages,
  icon,
  fullWidth = true,
  className = "",
  children,
  disabled,
  type = "button",
  ...props
}: ButtonProps) {
  const { pending } = useFormStatus();
  const isPending = (type === "submit" && pending) || Boolean(loading);
  const [messageIndex, setMessageIndex] = useState(0);

  useEffect(() => {
    if (!isPending || !loadingMessages || loadingMessages.length < 2) {
      return;
    }
    const id = setInterval(() => {
      setMessageIndex((i) => (i + 1) % loadingMessages.length);
    }, LOADING_MESSAGE_INTERVAL_MS);
    return () => clearInterval(id);
  }, [isPending, loadingMessages]);

  const loadingLabel = loadingMessages && loadingMessages.length > 0 ? loadingMessages[messageIndex] : (loadingText ?? children);

  return (
    <button
      type={type}
      disabled={disabled || isPending}
      className={`inline-flex items-center justify-center font-semibold transition-all duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:active:scale-100 ${SIZE_CLASSES[size]} ${VARIANT_CLASSES[variant]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...props}
    >
      {isPending ? (
        <>
          <ThreeDotLoader />
          {loadingLabel}
        </>
      ) : (
        <>
          {icon}
          {children}
        </>
      )}
    </button>
  );
}
