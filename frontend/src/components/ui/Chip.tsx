import type { ButtonHTMLAttributes } from "react";
import styles from "./Chip.module.css";
import { cx } from "@/lib/cx";

interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected: boolean;
}

/** A toggle button styled as a pill. Exposes state via aria-pressed. */
export function Chip({ selected, className, children, ...rest }: ChipProps) {
  return (
    <button type="button" aria-pressed={selected} className={cx(styles.chip, className)} {...rest}>
      {children}
    </button>
  );
}
