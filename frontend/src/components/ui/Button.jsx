import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary:
    'bg-[#1b365d] text-white border border-[#1b365d] hover:bg-[#142947] hover:border-[#142947] disabled:bg-slate-300 disabled:border-slate-300 disabled:text-slate-500',
  secondary:
    'bg-white text-slate-700 border border-[#cbd2dc] hover:bg-slate-50 hover:text-slate-900 disabled:bg-slate-50 disabled:text-slate-400',
  ghost:
    'bg-transparent text-slate-600 border border-transparent hover:bg-slate-100 hover:text-slate-900 disabled:text-slate-300',
  danger:
    'bg-white text-rose-700 border border-rose-200 hover:bg-rose-50 disabled:text-rose-300',
};

const SIZES = {
  sm: 'h-8 px-3 text-xs',
  md: 'h-9 px-3.5 text-sm',
  lg: 'h-10 px-4 text-sm',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  type = 'button',
  children,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md font-medium transition-colors disabled:cursor-not-allowed ${VARIANTS[variant] || VARIANTS.primary} ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {children}
    </button>
  );
}
