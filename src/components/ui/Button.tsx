import React from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'clinical' | 'danger' | 'icon';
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
    'bg-[#D6B46A] text-[#0B0D10] hover:bg-[#E8CC8D] active:bg-[#C6A257] font-semibold shadow-[0_2px_10px_rgba(214,180,106,0.18)] disabled:bg-[#D6B46A]/45',
  secondary:
    'bg-[#1D242C] text-[#F5F5F2] border border-white/12 hover:bg-[#252E38] hover:border-white/20 font-medium',
  tertiary:
    'bg-transparent text-[#A6ADB7] hover:text-[#F5F5F2] hover:bg-white/[0.06] font-medium',
  clinical:
    'bg-[#38A8A0]/15 text-[#7CE0D8] border border-[#38A8A0]/30 hover:bg-[#38A8A0]/25 font-semibold',
  danger:
    'bg-[#E36B6B]/12 text-[#F3A5A5] border border-[#E36B6B]/30 hover:bg-[#E36B6B]/22 font-semibold',
  icon:
    'bg-transparent text-[#A6ADB7] hover:text-[#F5F5F2] hover:bg-white/[0.07] border border-transparent hover:border-white/10',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[36px] px-3 py-1.5 text-xs rounded-lg gap-1.5',
  md: 'min-h-[42px] sm:min-h-[40px] px-4 py-2 text-xs sm:text-sm rounded-xl gap-2',
  lg: 'min-h-[46px] px-5 py-2.5 text-sm rounded-xl gap-2',
};

const ICON_SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-9 w-9 rounded-lg',
  md: 'h-11 w-11 sm:h-10 sm:w-10 rounded-xl',
  lg: 'h-11 w-11 rounded-xl',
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
      className={`inline-flex items-center justify-center whitespace-nowrap shrink-0 transition-all duration-150 active:scale-[0.98] disabled:opacity-55 disabled:cursor-not-allowed disabled:active:scale-100 cursor-pointer ${VARIANT_CLASSES[variant]} ${sizing} ${className}`}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin shrink-0" /> : leftIcon}
      {children}
      {!loading && rightIcon}
    </button>
  );
});
