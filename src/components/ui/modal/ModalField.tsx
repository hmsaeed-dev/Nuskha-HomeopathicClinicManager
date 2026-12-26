import React from 'react';
import { type LucideIcon } from 'lucide-react';

/** Shared look for text inputs and selects inside popups. */
export const modalInputClass =
  'w-full h-[50px] pl-12 pr-4 rounded-[20px] bg-[#f0f3f2] border border-[#d7dfdc] text-base text-content-primary placeholder:text-content-secondary focus:outline-none focus:ring-2 focus:ring-brand-primary focus:bg-white transition-all';

const labelClass =
  'text-base font-semibold leading-5 text-content-primary border-l-[3px] border-brand-primary pl-2';

interface ModalFieldProps {
  label: string;
  htmlFor: string;
  icon: LucideIcon;
  required?: boolean;
  hint?: string;
  className?: string;
  /** An input or select styled with `modalInputClass`. */
  children: React.ReactNode;
}

export const ModalField: React.FC<ModalFieldProps> = ({
  label,
  htmlFor,
  icon: Icon,
  required = false,
  hint,
  className = '',
  children,
}) => (
  <div className={`flex min-w-0 flex-col gap-2 ${className}`}>
    <label htmlFor={htmlFor} className={labelClass}>
      {label} {required && <span className="text-reaction-aggravated">*</span>}
    </label>
    <div className="relative">
      <Icon className="w-5 h-5 text-brand-primary absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
      {children}
    </div>
    {hint && <p className="text-xs text-content-secondary">{hint}</p>}
  </div>
);

interface ModalChoiceProps<T extends string> {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string; icon: LucideIcon }>;
  onChange: (value: T) => void;
}

/** One-of-a-few picker shown as large buttons. */
export function ModalChoice<T extends string>({
  label,
  value,
  options,
  onChange,
}: ModalChoiceProps<T>) {
  return (
    <fieldset className="min-w-0">
      <legend className={`${labelClass} mb-2`}>{label}</legend>
      <div className="grid grid-cols-3 gap-1.5">
        {options.map(({ value: optionValue, label: optionLabel, icon: Icon }) => (
          <button
            key={optionValue}
            type="button"
            aria-pressed={value === optionValue}
            onClick={() => onChange(optionValue)}
            className={`h-[66px] rounded-[22px] border flex flex-col items-center justify-center gap-1 text-sm font-medium transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-brand-primary ${
              value === optionValue
                ? 'bg-brand-primary text-white border-brand-primary shadow-sm'
                : 'bg-[#f0f3f2] text-content-primary border-[#d7dfdc] hover:bg-[#e9efed]'
            }`}
          >
            <Icon className="w-[22px] h-[22px]" strokeWidth={2.2} />
            {optionLabel}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
