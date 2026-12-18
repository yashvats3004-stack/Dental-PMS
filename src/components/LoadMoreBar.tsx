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
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
      <span>
        Showing <strong className="font-mono text-slate-900">{shownCount}</strong> of{' '}
        <strong className="font-mono text-slate-900">{totalCount}</strong> {itemLabel}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onShowMore}
          className="min-h-[36px] rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 font-semibold text-teal-800 hover:bg-teal-100"
        >
          Load {nextBatch} More
        </button>
        {remaining > pageSize && (
          <button
            type="button"
            onClick={onShowAll}
            className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
          >
            Show All ({totalCount})
          </button>
        )}
      </div>
    </div>
  );
}
