"use client";

import { useEffect } from "react";
import { motion, useSpring, useTransform } from "framer-motion";

interface AnimatedNumberProps {
  value: number | null;
  /** Format the integer part; defaults to locale grouping. */
  format?: (n: number) => string;
  className?: string;
}

/**
 * Rolls from the previous value to the new one with a spring, in a
 * tabular-nums display font. A CSS glow-pulse replays on every value change.
 */
export default function AnimatedNumber({ value, format, className }: AnimatedNumberProps) {
  const spring = useSpring(value ?? 0, { stiffness: 70, damping: 20 });

  useEffect(() => {
    spring.set(value ?? 0);
  }, [value, spring]);

  const fmt = format ?? ((n: number) => n.toLocaleString("en-US"));
  const text = useTransform(spring, (v) => fmt(Math.round(v)));

  if (value === null) {
    return <span className={`num-display opacity-40 ${className ?? ""}`}>—</span>;
  }

  return (
    <motion.span key={value} className={`num-display glow-pulse inline-block ${className ?? ""}`}>
      <motion.span className="inline-block tabular-nums">{text}</motion.span>
    </motion.span>
  );
}
