import React from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant =
  | 'primary'
  | 'cta'
  | 'secondary'
  | 'tertiary'
  | 'clinical'
  | 'danger'
  | 'icon';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#142B3C] text-[#FFFEFB] border border-[#E8D6B3]/30 hover:bg-[#203D50] hover:border-[#C6A46A]/55 active:bg-[#0F2230] font-semibold shadow-[0_6px_18px_rgba(20,43,60,0.20),inset_0_1px_0_rgba(232,214,179,0.22)]',
  cta:
    'bg-gradient-to-br from-[#E8D6B3] via-[#D4B379] to-[#C6A46A] text-[#142B3C] border border-[#9E7E46]/35 hover:brightness-[1.03] font-bold shadow-[0_6px_18px_rgba(198,164,106,0.28),inset_0_1px_0_rgba(255,254,251,0.55)]',
  secondary:
    'bg-[#FFFEFB] text-[#142B3C] border border-[#DFD7C8] hover:bg-[#F7F5F0] hover:border-[#C6A46A] active:bg-[#EFECE4] font-semibold shadow-[0_2px_6px_rgba(20,43,60,0.05)]',
  tertiary:
    'bg-transparent text-[#68747C] hover:text-[#142B3C] hover:bg-[#EFECE4]/80 font-medium',
  clinical:
    'bg-[#247A63]/10 text-[#1D6350] border border-[#247A63]/28 hover:bg-[#247A63]/16 font-semibold shadow-[0_1px_3px_rgba(36,122,99,0.08)]',
  danger:
    'bg-[#B94D4D]/8 text-[#9E3C3C] border border-[#B94D4D]/28 hover:bg-[#B94D4D]/15 font-semibold',
  icon:
    'bg-transparent text-[#68747C] hover:text-[#142B3C] hover:bg-[#EFECE4]/85 border border-transparent hover:border-[#E5DFD3]',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[38px] px-3.5 py-1.5 text-xs rounded-[14px] gap-1.5',
  md: 'min-h-[44px] sm:min-h-[42px] px-4 py-2 text-xs sm:text-sm rounded-[15px] gap-2',
  lg: 'min-h-[48px] px-5 py-2.5 text-sm rounded-[16px] gap-2',
};

const ICON_SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-9 w-9 rounded-[12px]',
  md: 'h-11 w-11 sm:h-10 sm:w-10 rounded-[14px]',
  lg: 'h-11 w-11 rounded-[14px]',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'secondary',
    size = 'md',
    loading = false,
    leftIcon,
    rightIcon,
    disabled,
    className = '',
    children,
    type = 'button',
    ...rest
  },
  ref
) {
  const isDisabled = disabled || loading;
  const sizing = variant === 'icon' ? ICON_SIZE_CLASSES[size] : SIZE_CLASSES[size];

  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      className={`inline-flex items-center justify-center whitespace-nowrap shrink-0 transition-all duration-150 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 cursor-pointer ${VARIANT_CLASSES[variant]} ${sizing} ${className}`}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin shrink-0" /> : leftIcon}
      {children}
      {!loading && rightIcon}
    </button>
  );
});
