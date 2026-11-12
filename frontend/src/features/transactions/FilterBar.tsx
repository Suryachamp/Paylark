"use client";

import { useCallback, useId, useState } from "react";
import styles from "./FilterBar.module.css";
import { Field } from "@/components/ui/Field";
import { Chip } from "@/components/ui/Chip";
import { Button } from "@/components/ui/Button";
import { IconClose, IconFilter, IconSearch } from "@/components/ui/Icons";
import { useSyncedInput } from "@/hooks/useSyncedInput";
import { STATUS_LABEL } from "@/lib/format";
import { PAYMENT_STATUSES, type Facets } from "@/lib/types";
import { activeFilterCount, type SortKey, type SortOrder, type TableStateApi } from "./filters";

const sanitizeAmount = (v: string) => {
  const cleaned = v.replace(/[^\d.]/g, "");
  const [whole, ...rest] = cleaned.split(".");
  return rest.length ? `${whole}.${rest.join("").slice(0, 2)}` : whole;
};

export function FilterBar({ table, facets }: { table: TableStateApi; facets?: Facets }) {
  const { state, setFilters, toggleCategory, toggleStatus, resetFilters, setSortExplicit } = table;
  const [expanded, setExpanded] = useState(false);
  const panelId = useId();
  const count = activeFilterCount(state);

  const commitQ = useCallback((q: string) => setFilters({ q }), [setFilters]);
  // An inverted range is shown as an error and simply not applied. The pending
  // value is retried automatically once the other bound changes.
  const commitMin = useCallback(
    (v: string) => {
      if (v && state.max && Number(v) > Number(state.max)) return;
      setFilters({ min: v.replace(/\.$/, "") });
    },
    [setFilters, state.max],
  );
  const commitMax = useCallback(
    (v: string) => {
      if (v && state.min && Number(v) < Number(state.min)) return;
      setFilters({ max: v.replace(/\.$/, "") });
    },
    [setFilters, state.min],
  );
  const [q, setQ] = useSyncedInput(state.q, commitQ, 250);
  const [min, setMin] = useSyncedInput(state.min, commitMin, 400);
  const [max, setMax] = useSyncedInput(state.max, commitMax, 400);
  const amountInvalid = !!min && !!max && Number(min) > Number(max);

  function setDate(which: "from" | "to", value: string) {
    // Keep the range valid instead of letting the API reject it.
    if (which === "from") setFilters({ from: value, to: state.to && value && value > state.to ? value : state.to });
    else setFilters({ to: value, from: state.from && value && value < state.from ? value : state.from });
  }

  return (
    <div className={styles.bar}>
      <div className={styles.top}>
        <Field
          className={styles.search}
          label="Search merchants"
          hideLabel
          type="search"
          placeholder="Search merchants"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          prefix={<IconSearch />}
          suffix={
            q ? (
              <button type="button" className={styles.clear} onClick={() => setQ("")} aria-label="Clear search">
                <IconClose />
              </button>
            ) : null
          }
          autoComplete="off"
          spellCheck={false}
        />
        <label className={styles.sortSelect}>
          <span className="visually-hidden">Sort by</span>
          <select
            value={`${state.sort}:${state.order}`}
            onChange={(e) => {
              const [s, o] = e.target.value.split(":") as [SortKey, SortOrder];
              setSortExplicit(s, o);
            }}
          >
            <option value="date:desc">Newest first</option>
            <option value="date:asc">Oldest first</option>
            <option value="amount:desc">Highest amount</option>
            <option value="amount:asc">Lowest amount</option>
          </select>
        </label>
        <Button
          className={styles.toggle}
          variant="secondary"
          iconLeft={<IconFilter />}
          aria-expanded={expanded}
          aria-controls={panelId}
          onClick={() => setExpanded((v) => !v)}
        >
          Filters{count > 0 && <span className={styles.count}>{count}</span>}
        </Button>
      </div>

      <div id={panelId} className={styles.panel} data-expanded={expanded}>
        <fieldset className={styles.group}>
          <legend className={styles.legend}>Category</legend>
          <div className={styles.chips}>
            {facets
              ? facets.categories.map((c) => (
                  <Chip key={c} selected={state.categories.includes(c)} onClick={() => toggleCategory(c)}>
                    {c}
                  </Chip>
                ))
              : Array.from({ length: 8 }, (_, i) => <span key={i} className={styles.chipSkeleton} />)}
          </div>
        </fieldset>

        <div className={styles.row}>
          <fieldset className={styles.group}>
            <legend className={styles.legend}>Status</legend>
            <div className={styles.chips}>
              {PAYMENT_STATUSES.map((s) => (
                <Chip key={s} selected={state.statuses.includes(s)} onClick={() => toggleStatus(s)}>
                  {STATUS_LABEL[s]}
                </Chip>
              ))}
            </div>
          </fieldset>

          <fieldset className={styles.group}>
            <legend className={styles.legend}>Date</legend>
            <div className={styles.pair}>
              <Field
                label="From date"
                hideLabel
                type="date"
                value={state.from}
                min={facets?.date_min}
                max={state.to || facets?.date_max}
                onChange={(e) => setDate("from", e.target.value)}
              />
              <span className={styles.dash} aria-hidden>
                –
              </span>
              <Field
                label="To date"
                hideLabel
                type="date"
                value={state.to}
                min={state.from || facets?.date_min}
                max={facets?.date_max}
                onChange={(e) => setDate("to", e.target.value)}
              />
            </div>
          </fieldset>

          <fieldset className={styles.group}>
            <legend className={styles.legend}>Amount (₹)</legend>
            <div className={styles.pair}>
              <Field
                label="Minimum amount"
                hideLabel
                inputMode="decimal"
                placeholder="Min"
                value={min}
                onChange={(e) => setMin(sanitizeAmount(e.target.value))}
                aria-invalid={amountInvalid || undefined}
              />
              <span className={styles.dash} aria-hidden>
                –
              </span>
              <Field
                label="Maximum amount"
                hideLabel
                inputMode="decimal"
                placeholder="Max"
                value={max}
                onChange={(e) => setMax(sanitizeAmount(e.target.value))}
                aria-invalid={amountInvalid || undefined}
              />
            </div>
            {amountInvalid && (
              <p className={styles.error} role="alert">
                Min is higher than max.
              </p>
            )}
          </fieldset>
        </div>

        {(count > 0 || state.q) && (
          <div className={styles.footer}>
            <Button variant="ghost" size="sm" onClick={resetFilters} iconLeft={<IconClose />}>
              Clear all filters
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
