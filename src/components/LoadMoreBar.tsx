import React from 'react';

interface LoadMoreBarProps {
  shownCount: number;
  totalCount: number;
  pageSize?: number;
  itemLabel?: string;
  onShowMore: () => void;
  onShowAll: () => void;
}

export function LoadMoreBar({
  shownCount,
  totalCount,
  pageSize = 35,
  itemLabel = 'records',
  onShowMore,
  onShowAll,
}: LoadMoreBarProps) {
  if (totalCount <= shownCount) return null;
  const remaining = totalCount - shownCount;
  const nextBatch = Math.min(pageSize, remaining);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] px-4 py-3 text-xs text-[#68747C]">
      <span>
        Showing <strong className="font-mono text-[#172B3A] tabular-nums">{shownCount}</strong> of{' '}
        <strong className="font-mono text-[#172B3A] tabular-nums">{totalCount}</strong> {itemLabel}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onShowMore}
          className="min-h-[38px] rounded-lg border border-[#C6A46A]/35 bg-[#E8D6B3]/40 px-3 py-1.5 font-semibold text-[#8F6F36] hover:bg-[#E8D6B3]/65 transition-colors"
        >
          Load {nextBatch} More
        </button>
        {remaining > pageSize && (
          <button
            type="button"
            onClick={onShowAll}
            className="min-h-[38px] rounded-lg border border-[#DFD7C8] bg-[#F4F0E7] px-3 py-1.5 font-medium text-[#3C4D58] hover:bg-[#EAE4D6] hover:text-[#172B3A] transition-colors"
          >
            Show All ({totalCount})
          </button>
        )}
      </div>
    </div>
  );
}
