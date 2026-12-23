export function nextPath(raw: string | null) {
  if (
    !raw ||
    !/^\/(post|swaps|matches|groups|alerts|account|admin|item\/[0-9a-f-]{36}|saved)(\?[a-z0-9=&-]+)?$/i.test(
      raw,
    )
  )
    return "/";
  return raw;
}
export function normalizePhone(raw: string) {
  const clean = raw.replace(/[\s()-]/g, "");
  return clean.replace(/^(0|\+?256)/, "+256");
}
export function message(err: unknown) {
  return err instanceof Error && err.message.length < 160
    ? err.message
    : "Something went wrong. Please try again.";
}
