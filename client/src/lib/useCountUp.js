// Anima un numero desde 0 hasta target con easing (usado en el gauge y las metric cards).
import { useEffect, useRef, useState } from "react";

export function useCountUp(target, { duration = 1200, decimals = 0 } = {}) {
  const [value, setValue] = useState(0);
  const rafRef = useRef();
  const startRef = useRef(null);

  useEffect(() => {
    if (typeof target !== "number" || Number.isNaN(target)) return undefined;

    startRef.current = null;
    cancelAnimationFrame(rafRef.current);

    const step = (ts) => {
      if (startRef.current === null) startRef.current = ts;
      const progress = Math.min(1, (ts - startRef.current) / duration);
      const eased = 1 - Math.pow(1 - progress, 3); // easeOutCubic
      setValue(target * eased);
      if (progress < 1) rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);

    return () => cancelAnimationFrame(rafRef.current);
  }, [target, duration]);

  return Number(value.toFixed(decimals));
}
