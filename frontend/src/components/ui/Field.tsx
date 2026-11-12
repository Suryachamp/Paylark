import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from "react";
import styles from "./Field.module.css";
import { cx } from "@/lib/cx";

interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "prefix"> {
  label: string;
  hideLabel?: boolean;
  prefix?: ReactNode;
  suffix?: ReactNode;
}

/** Labelled text/number/date input. Label is always present for screen readers. */
export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field(
  { label, hideLabel, prefix, suffix, className, id, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <div className={cx(styles.field, className)}>
      <label htmlFor={inputId} className={hideLabel ? "visually-hidden" : styles.label}>
        {label}
      </label>
      <div className={styles.control}>
        {prefix && <span className={styles.prefix}>{prefix}</span>}
        <input ref={ref} id={inputId} className={cx(styles.input, !!prefix && styles.hasPrefix)} {...rest} />
        {suffix && <span className={styles.suffix}>{suffix}</span>}
      </div>
    </div>
  );
});
