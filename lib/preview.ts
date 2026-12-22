// Keep the Postgres runtime out of the production client bundle.
export async function previewRequest<T>(
  who: number,
  fn: string,
  args: Record<string, unknown>,
): Promise<T> {
  if (process.env.NEXT_PUBLIC_SWAPIT_DEMO !== "1")
    throw Error("Demo disabled.");
  const path = "/swapit-preview/preview-runtime.mjs";
  const { execute } = await import(/* webpackIgnore: true */ path);
  return execute(who, fn, args);
}
