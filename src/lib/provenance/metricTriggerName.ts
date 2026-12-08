/**
 * Accessible name for a metric trigger.
 *
 * The formatted value is always spoken. When a label is set, it follows the
 * value so a reader who lands on the control hears both the count and what
 * it covers. The evidence panel title stays the label and is not this string.
 */
export function metricTriggerName(display: string, label?: string): string {
  const named = `Why this number: ${display}`;
  if (!label) return named;
  return `${named}. ${label}`;
}
