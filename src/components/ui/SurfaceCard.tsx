import type { ReactNode } from "react";

/**
 * Padded panel already used across the product.
 * Compose new layouts with `Card` from `@/components/ui/card`.
 * The filename stays off `Card.tsx` so it does not collide with `card.tsx`.
 */
interface CardProps {
  children: ReactNode;
  className?: string;
}

export default function Card({ children, className = "" }: CardProps) {
  return (
    <div
      className={`rounded-xl border border-lacuna-lavender/40 bg-white p-6 shadow-sm ${className}`}
    >
      {children}
    </div>
  );
}
