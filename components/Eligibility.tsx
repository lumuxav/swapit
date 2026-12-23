import { formatUgx } from "@/lib/format";
import { useLanguage } from "./Language";
export function Eligibility({ cap }: { cap: number }) {
  const { t } = useLanguage();
  return (
    <div className="safety" role="status">
      {t(
        "This offer exceeds the starter limit. While a participant is new, choose items and a top-up of {limit} or less.",
        { limit: formatUgx(cap) },
      )}
    </div>
  );
}
