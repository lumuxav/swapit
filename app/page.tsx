import { ItemFeed } from "@/components/ItemFeed";

export default function HomePage() {
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          Swap goods without cash.
        </h1>
        <p className="text-sm leading-relaxed text-muted">
          Post what you have and what you want. Meet in a busy public spot and
          trade face to face.
        </p>
      </div>

      <div className="rounded-lg border border-line border-l-4 border-l-accent bg-surface px-3.5 py-2.5 text-xs leading-relaxed text-ink">
        <strong>Safety reminder:</strong> SwapIt connects people and does not
        guarantee swaps. Always inspect items before you swap.
      </div>

      <ItemFeed />
    </div>
  );
}
