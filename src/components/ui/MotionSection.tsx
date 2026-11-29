import type { ReactNode } from "react";

interface MotionSectionProps {
  id?: string;
  className?: string;
  delay?: number;
  children: ReactNode;
  /** Skip the entrance. Use for the census and other first-screen facts. */
  immediate?: boolean;
}

/**
 * Section wrapper. The entrance is a CSS animation that ends visible.
 *
 * Framer's `whileInView` left these sections at opacity 0 after the
 * element was already on screen. A finite animation cannot stay there:
 * when it finishes, the section is opaque. Reduced motion short-circuits
 * the duration in the global stylesheet.
 */
export default function MotionSection({
  id,
  className = "",
  delay = 0,
  children,
  immediate = false,
}: MotionSectionProps) {
  return (
    <section
      id={id}
      className={immediate ? className : `${className} section-in`.trim()}
      style={immediate || delay <= 0
        ? undefined
        : { animationDelay: `${delay}s` }}
    >
      {children}
    </section>
  );
}
