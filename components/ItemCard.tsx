import type { OpenItem } from "@/lib/types";
import { formatPostedDate, formatUgx } from "@/lib/format";

interface ItemCardProps {
  item: OpenItem;
}

// Signature card: Has on the left, Wants on the right with a 4px mango left border.
export function ItemCard({ item }: ItemCardProps) {
  const postedLabel = formatPostedDate(item.created_at);

  return (
    <article className="overflow-hidden rounded-xl border border-line bg-surface">
      <div className="grid grid-cols-2">
        <div className="p-3.5 pr-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
            Has
          </p>
          <h2 className="mt-1 break-words text-sm font-semibold leading-snug text-ink sm:text-base">
            {item.title}
          </h2>
          {item.description && (
            <p className="mt-1 line-clamp-2 break-words text-xs leading-relaxed text-muted">
              {item.description}
            </p>
          )}
        </div>

        <div className="border-l-4 border-accent p-3.5 pl-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-brand">
            Wants
          </p>
          <p className="mt-1 break-words text-sm font-medium leading-snug text-ink sm:text-base">
            {item.wants?.trim() ? item.wants : "Open to offers"}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-line bg-page/60 px-3.5 py-2 text-xs text-muted">
        {item.area && <span>{item.area}</span>}
        {item.area && item.condition && <span aria-hidden="true">·</span>}
        {item.condition && <span>{item.condition}</span>}
        {(item.area || item.condition) && <span aria-hidden="true">·</span>}
        <span className="font-medium text-ink">
          About {formatUgx(item.est_value_ugx)}
        </span>
        {postedLabel && <span className="ml-auto">{postedLabel}</span>}
      </div>
    </article>
  );
}
