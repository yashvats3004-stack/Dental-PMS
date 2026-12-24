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
      className={`rounded-[20px] border transition-all duration-150 bg-[#FFFEFB] border-[#E5DFD3] ${
        elevated
          ? 'shadow-[0_14px_34px_rgba(20,43,60,0.09),0_3px_10px_rgba(20,43,60,0.04)]'
          : 'shadow-[0_2px_10px_rgba(20,43,60,0.04),0_1px_2px_rgba(20,43,60,0.03)]'
      } ${interactive ? 'hover:border-[#C6A46A]/65 hover:shadow-[0_8px_22px_rgba(20,43,60,0.08)]' : ''} ${className}`}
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
        <h3 className="font-display text-sm sm:text-[15px] font-bold tracking-tight text-[#172B3A] truncate">
          {title}
        </h3>
        {subtitle && <p className="mt-0.5 text-xs text-[#68747C] truncate">{subtitle}</p>}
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
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EFECE4] border border-[#E5DFD3] text-[#68747C]">
        {icon}
      </div>
      <p className="mt-3.5 text-sm font-semibold text-[#172B3A]">{title}</p>
      {description && (
        <p className="mt-1 text-xs text-[#68747C] max-w-xs leading-relaxed">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`df-skeleton rounded-xl ${className}`} aria-hidden="true" />;
}
