/**
 * Only allow same-origin, root-relative redirect targets. Prevents open redirects
 * from a crafted `?next=https://...` query parameter.
 */
export function safeNextPath(value: string | null | undefined, fallback: string) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return fallback;
  }
  return value;
}
