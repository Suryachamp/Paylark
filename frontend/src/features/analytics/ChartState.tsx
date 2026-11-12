import styles from "./ChartState.module.css";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";

export function ChartLoading({ rows = 6 }: { rows?: number }) {
  return (
    <div className={styles.loading} aria-label="Loading chart">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} height={14} width={`${90 - i * 12}%`} />
      ))}
    </div>
  );
}

export function ChartMessage({ title, text, onRetry }: { title: string; text?: string; onRetry?: () => void }) {
  return (
    <div className={styles.message} role={onRetry ? "alert" : undefined}>
      <p className={styles.title}>{title}</p>
      {text && <p className={styles.text}>{text}</p>}
      {onRetry && (
        <Button size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
