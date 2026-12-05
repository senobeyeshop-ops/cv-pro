"use client";
import { useEffect, useState } from "react";

/** Perf 4 : on attend la fin de la frappe (300 ms) avant d'appeler le serveur. */
export function useDebounce<T>(value: T, delay = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}
