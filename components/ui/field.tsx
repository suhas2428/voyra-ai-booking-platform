import type { ComponentProps, ReactNode } from "react";

interface FieldProps { id: string; label: string; error?: string | undefined; hint?: ReactNode; className?: string; children: ReactNode }

export function Field({ id, label, error, hint, className = "", children }: FieldProps) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-[0.92rem] font-semibold">{label}</label>
      {children}
      {hint && !error && <p id={`${id}-hint`} className="mt-1 text-[0.88rem] text-faded">{hint}</p>}
      {error && <p id={`${id}-error`} className="mt-1 text-[0.92rem] font-semibold text-alert">{error}</p>}
    </div>
  );
}

interface TextFieldProps extends ComponentProps<"input"> { id: string; label: string; error?: string | undefined; hint?: string; wrapperClassName?: string }

export function TextField({ id, label, error, hint, wrapperClassName = "", ...input }: TextFieldProps) {
  return (
    <Field id={id} label={label} error={error} hint={hint} className={wrapperClassName}>
      <input id={id} className="field" aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined} {...input} />
    </Field>
  );
}
