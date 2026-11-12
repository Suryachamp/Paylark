"use client";

import { useState } from "react";
import styles from "./TransactionDrawer.module.css";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { Coin, IconCheck, IconCopy } from "@/components/ui/Icons";
import { formatDateTime, formatINR } from "@/lib/format";
import type { Transaction } from "@/lib/types";
import type { TableStateApi } from "./filters";
import { MerchantAvatar } from "./MerchantAvatar";
import { StatusBadge } from "./StatusBadge";
import { useTransaction } from "./queries";

export function TransactionDrawer({ table, fromList }: { table: TableStateApi; fromList?: Transaction }) {
  const id = table.state.txn;
  const { data: t, isPending, isError, error } = useTransaction(id, fromList);

  return (
    <Modal
      open={!!id}
      onClose={table.closeTransaction}
      variant="drawer"
      title="Transaction details"
      description={id ? <span className={styles.mono}>{id}</span> : undefined}
      footer={
        t && (
          <Button
            variant="secondary"
            block
            onClick={() => table.showMerchant(t.merchant)}
          >
            See all payments to {t.merchant}
          </Button>
        )
      }
    >
      {isError ? (
        <p className={styles.error} role="alert">
          {error.message}
        </p>
      ) : isPending || !t ? (
        <div className={styles.loading}>
          <Skeleton width={48} height={48} />
          <Skeleton width="60%" height={28} />
          <Skeleton width="40%" />
          <Skeleton height={160} />
        </div>
      ) : (
        <Details t={t} />
      )}
    </Modal>
  );
}

function Details({ t }: { t: Transaction }) {
  const rows: Array<[string, React.ReactNode]> = [
    ["Date & time", formatDateTime(t.occurred_at)],
    ["Category", t.category],
    ["Payment method", t.payment_method],
    ...(t.card_last4 ? [["Card", `${t.card_issuer ?? "Card"} •••• ${t.card_last4}`] as [string, string]] : []),
    ...(t.reference ? [["Reference", <CopyValue key="ref" value={t.reference} />] as [string, React.ReactNode]] : []),
    ...(t.description ? [["Description", t.description] as [string, string]] : []),
  ];

  return (
    <div className={styles.details}>
      <div className={styles.hero}>
        <MerchantAvatar name={t.merchant} size={48} />
        <div className={styles.heroText}>
          <p className={styles.merchant}>{t.merchant}</p>
          <p className={`num ${styles.amount}`}>{formatINR(t.amount)}</p>
          <StatusBadge status={t.status} />
        </div>
      </div>

      {t.failure_reason && (
        <p className={styles.failure}>
          <strong>Why it failed:</strong> {t.failure_reason}
        </p>
      )}

      <div className={styles.coins}>
        <Coin size={20} />
        {t.coins_earned > 0 ? (
          <span>
            Earned <strong className="num">{t.coins_earned}</strong> coin{t.coins_earned === 1 ? "" : "s"} on this payment
          </span>
        ) : (
          <span className={styles.coinsNone}>
            {t.status === "success"
              ? "Under ₹100, so no coins on this one"
              : "Coins are only earned on successful payments"}
          </span>
        )}
      </div>

      <dl className={styles.list}>
        {rows.map(([k, v]) => (
          <div key={k} className={styles.item}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function CopyValue({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <span className={styles.copy}>
      <span className={styles.mono}>{value}</span>
      <button
        type="button"
        className={styles.copyButton}
        aria-label={copied ? "Copied" : `Copy ${value}`}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          } catch {
            /* clipboard blocked: the value is still selectable */
          }
        }}
      >
        {copied ? <IconCheck /> : <IconCopy />}
      </button>
    </span>
  );
}
