"use client";

import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useEffect } from "react";
import { formatInr } from "@/lib/domain/money";

/** A rupee total that counts to its new value. Screen readers hear only the final amount. */
export function CountingPrice({ amount, className = "" }: { amount: number; className?: string }) {
  const value = useMotionValue(amount);
  const text = useTransform(value, (latest) => formatInr(Math.round(latest)));
  const isReduced = useReducedMotion();
  useEffect(() => {
    if (isReduced) {
      value.jump(amount);
      return;
    }
    const counting = animate(value, amount, { duration: 0.35, ease: "easeOut" });
    return () => counting.stop();
  }, [amount, isReduced, value]);
  return (
    <span className={className}>
      <motion.span aria-hidden="true">{text}</motion.span>
      <span className="sr-only" aria-live="polite">{formatInr(amount)}</span>
    </span>
  );
}
