import styles from "./Pagination.module.css";
import { Button } from "@/components/ui/Button";
import { IconChevronLeft, IconChevronRight } from "@/components/ui/Icons";
import { formatCount } from "@/lib/format";

interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  pageSizeOptions?: number[];
}

export function Pagination({
  page,
  pageSize,
  total,
  totalPages,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [25, 50, 100],
}: PaginationProps) {
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <nav className={styles.bar} aria-label="Pagination">
      <p className={styles.summary}>
        <span className="num">
          {formatCount(from)}–{formatCount(to)}
        </span>{" "}
        of <span className="num">{formatCount(total)}</span>
      </p>
      <div className={styles.controls}>
        <label className={styles.size}>
          <span className={styles.sizeLabel}>Rows</span>
          <select value={pageSize} onChange={(e) => onPageSizeChange(Number(e.target.value))} className={styles.select}>
            {pageSizeOptions.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <span className={styles.pageInfo} aria-live="polite">
          Page <span className="num">{page}</span> of <span className="num">{formatCount(totalPages)}</span>
        </span>
        <Button size="sm" variant="secondary" onClick={() => onPageChange(page - 1)} disabled={page <= 1} aria-label="Previous page">
          <IconChevronLeft />
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          aria-label="Next page"
        >
          <IconChevronRight />
        </Button>
      </div>
    </nav>
  );
}
