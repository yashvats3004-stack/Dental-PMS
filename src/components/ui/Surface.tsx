import React from 'react';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  elevated?: boolean;
  interactive?: boolean;
}

export function Card({
  elevated = false,
  interactive = false,
  className = '',
  children,
  ...rest
}: CardProps) {
  return (
    <div
      className={`rounded-2xl border transition-colors duration-150 ${
        elevated
          ? 'bg-[#1D242C] border-white/12 shadow-[0_12px_32px_rgba(0,0,0,0.4)]'
          : 'bg-[#171C22] border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.35)]'
      } ${interactive ? 'hover:border-[#D6B46A]/40' : ''} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

export function SectionHeader({
  title,
  subtitle,
  action,
  className = '',
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 ${className}`}>
      <div className="min-w-0">
        <h3 className="font-display text-sm sm:text-[15px] font-bold tracking-tight text-[#F5F5F2] truncate">
          {title}
        </h3>
        {subtitle && <p className="mt-0.5 text-xs text-[#A6ADB7] truncate">{subtitle}</p>}
      </div>
      {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className = '',
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`px-6 py-10 text-center flex flex-col items-center justify-center ${className}`}>
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.04] border border-white/[0.08] text-[#A6ADB7]">
        {icon}
      </div>
      <p className="mt-3.5 text-sm font-semibold text-[#F5F5F2]">{title}</p>
      {description && (
        <p className="mt-1 text-xs text-[#A6ADB7] max-w-xs leading-relaxed">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`df-skeleton rounded-lg ${className}`} aria-hidden="true" />;
}
