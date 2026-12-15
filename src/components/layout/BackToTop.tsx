"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";

export default function BackToTop() {
  const [visible, setVisible] = useState(false);
  const reduceMotion = useReducedMotion() === true;

  useEffect(() => {
    const onScroll = () =>
      setVisible(window.scrollY > window.innerHeight * 1.5);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => {
        const main = document.getElementById("main-content");
        window.scrollTo({
          top: 0,
          behavior: reduceMotion ? "auto" : "smooth",
        });
        if (main instanceof HTMLElement) main.focus();
      }}
      className="no-print fixed bottom-6 right-6 z-40 touch-target rounded-full bg-lacuna-plum px-4 py-2 text-sm font-medium text-primary-foreground shadow-lg transition-opacity hover:bg-lacuna-blue focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lacuna-lavender"
    >
      Back to top
    </button>
  );
}
