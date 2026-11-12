import type { ReactNode } from "react";
import styles from "./Badge.module.css";
import { cx } from "@/lib/cx";

export type BadgeTone = "success" | "warning" | "danger" | "neutral" | "accent" | "coin";

export function Badge({ tone = "neutral", children, dot }: { tone?: BadgeTone; children: ReactNode; dot?: boolean }) {
  return (
    <span className={cx(styles.badge, styles[tone])}>
      {dot && <span className={styles.dot} aria-hidden />}
      {children}
    </span>
  );
}
