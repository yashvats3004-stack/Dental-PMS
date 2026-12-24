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
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#171C22] px-4 py-3 text-xs text-[#A6ADB7]">
      <span>
        Showing <strong className="font-mono text-[#F5F5F2] tabular-nums">{shownCount}</strong> of{' '}
        <strong className="font-mono text-[#F5F5F2] tabular-nums">{totalCount}</strong> {itemLabel}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onShowMore}
          className="min-h-[38px] rounded-lg border border-[#D6B46A]/35 bg-[#D6B46A]/12 px-3 py-1.5 font-semibold text-[#E8CC8D] hover:bg-[#D6B46A]/20 transition-colors"
        >
          Load {nextBatch} More
        </button>
        {remaining > pageSize && (
          <button
            type="button"
            onClick={onShowAll}
            className="min-h-[38px] rounded-lg border border-white/12 bg-[#1D242C] px-3 py-1.5 font-medium text-[#C7CDD6] hover:bg-[#252E38] hover:text-[#F5F5F2] transition-colors"
          >
            Show All ({totalCount})
          </button>
        )}
      </div>
    </div>
  );
}
