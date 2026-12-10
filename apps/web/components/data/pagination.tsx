import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

type PaginationProps = {
  shown: number;
  pageIndex: number;
  hasPrevious: boolean;
  hasMore: boolean;
  totalCount?: number;
  onPrevious: () => void;
  onNext: () => void;
  noun: string;
};

/** Cursor pagination footer. Shows a total only when the API returns one (FRONTEND_DESIGN.md C14). */
export function Pagination({ shown, pageIndex, hasPrevious, hasMore, totalCount, onPrevious, onNext, noun }: PaginationProps) {
  return (
    <nav aria-label={`${noun} pagination`} className="flex items-center justify-between gap-4">
      <p className="text-caption text-ink-muted" aria-live="polite">
        Page {pageIndex + 1} · {shown} {noun}
        {typeof totalCount === "number" ? ` of ${totalCount}` : ""}
      </p>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" onClick={onPrevious} disabled={!hasPrevious}>
          <ChevronLeft aria-hidden />
          Previous
        </Button>
        <Button variant="secondary" size="sm" onClick={onNext} disabled={!hasMore}>
          Next
          <ChevronRight aria-hidden />
        </Button>
      </div>
    </nav>
  );
}
