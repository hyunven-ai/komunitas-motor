/** Page to open after login. Only paths inside this site under `prefixes` are accepted. */
export function safeRedirectPath(
  value: string | null | undefined,
  prefixes: string[],
  fallback: string
): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || /[\\\s]/.test(value)) {
    return fallback;
  }
  const allowed = prefixes.some(
    (p) => value === p || value.startsWith(`${p}/`) || value.startsWith(`${p}?`)
  );
  return allowed && !value.startsWith("/admin/login") ? value : fallback;
}
