"use client";

import { useCallback, useEffect, useRef } from "react";
import { motion, useSpring, useTransform } from "framer-motion";
import { formatCount } from "@/lib/format-count";

interface AnimatedNumberProps {
  value: number | null;
  /** Format the RAW (unrounded) value on every frame; defaults to formatCount. */
  format?: (n: number) => string;
  className?: string;
}

/** Safety floor for the auto-fit font shrink; never grows the font. */
const MIN_FONT_SCALE = 0.4;
/** Slack (px) before we consider the text "exceeding" the container. */
const FIT_EPSILON = 0.5;

/**
 * Rolls the underlying raw value from the previous value to the new one with
 * a spring (count-up/roll), and renders it through `format` on EVERY frame,
 * so e.g. 11.9k -> 12k moves smoothly. No rounding of the raw value; the
 * formatter (formatCount) truncates, never overstates.
 *
 * Number sits in a FIXED-WIDTH container (tabular-nums, white-space: nowrap)
 * so the bar never resizes when digits or the k/m suffix change. A small
 * safety auto-fit ONLY shrinks the font if the text ever exceeds the
 * container; it never grows it.
 *
 * A CSS glow-pulse replays on every value change (keyed remount).
 */
export default function AnimatedNumber({ value, format, className }: AnimatedNumberProps) {
  const spring = useSpring(value ?? 0, { stiffness: 70, damping: 20 });

  useEffect(() => {
    spring.set(value ?? 0);
  }, [value, spring]);

  const fmt = format ?? formatCount;
  // raw spring value -> formatter on every frame (no Math.round)
  const text = useTransform(spring, (v) => fmt(v));

  const outerRef = useRef<HTMLSpanElement | null>(null);
  const innerRef = useRef<HTMLSpanElement | null>(null);
  const frameRef = useRef<number>(0);

  /** Shrink inner font (only) if content exceeds the fixed container. */
  const fitNow = useCallback(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;

    // Reset to inherited base size, measure natural content width...
    inner.style.fontSize = "";
    const natural = inner.scrollWidth; // px at base font
    const available = outer.clientWidth; // fixed container width

    if (natural > available + FIT_EPSILON && natural > 0 && available > 0) {
      const scale = Math.max(MIN_FONT_SCALE, available / natural);
      inner.style.fontSize = `${(scale * 100).toFixed(2)}%`;
    } else {
      inner.style.fontSize = ""; // fits: base size; never enlarge
    }
  }, []);

  /** Coalesce fit checks to one per animation frame. */
  const scheduleFit = useCallback(() => {
    if (typeof requestAnimationFrame === "undefined") {
      fitNow();
      return;
    }
    if (typeof cancelAnimationFrame !== "undefined") cancelAnimationFrame(frameRef.current);
    frameRef.current = requestAnimationFrame(fitNow);
  }, [fitNow]);

  // After every render (mount / remount / value change / size change).
  useEffect(() => {
    scheduleFit();
  });

  // On every animation frame emitted by framer-motion.
  useEffect(() => {
    const unsub = text.on("change", scheduleFit);
    return unsub;
  }, [text, scheduleFit]);

  // Re-measure when the container itself resizes.
  useEffect(() => {
    const outer = outerRef.current;
    if (!outer || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(scheduleFit);
    ro.observe(outer);
    return () => ro.disconnect();
  }, [scheduleFit, value]);

  // Cancel any pending frame on unmount.
  useEffect(
    () => () => {
      if (frameRef.current && typeof cancelAnimationFrame !== "undefined") cancelAnimationFrame(frameRef.current);
    },
    [],
  );

  if (value === null) {
    return <span className={`num-display opacity-40 ${className ?? ""}`}>—</span>;
  }

  return (
    <motion.span
      key={value}
      ref={outerRef}
      className={`num-display num-fixed glow-pulse inline-block ${className ?? ""}`}
    >
      <motion.span ref={innerRef} className="inline-block tabular-nums whitespace-nowrap">
        {text}
      </motion.span>
    </motion.span>
  );
}
