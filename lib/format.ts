import type { Translate } from "./luganda";

// Format Ugandan shillings with comma separators (e.g. "UGX 450,000").
export function formatUgx(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "Value not set";
  }
  return `UGX ${Math.round(value).toLocaleString("en-US")}`;
}

// Short, plain date text for item cards.
export function formatPostedDate(isoDate: string, t: Translate): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const diffMs = Date.now() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays <= 0) {
    return t("Today");
  }
  if (diffDays === 1) {
    return t("Yesterday");
  }
  if (diffDays < 7) {
    return t("{n} days ago", { n: diffDays });
  }

  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
}
