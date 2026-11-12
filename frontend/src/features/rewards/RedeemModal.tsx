"use client";

import { useRef, useState } from "react";
import styles from "./RedeemModal.module.css";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { Coin, IconAlert, IconCheck, IconCopy } from "@/components/ui/Icons";
import { ApiError } from "@/lib/api";
import { formatCount } from "@/lib/format";
import type { Redemption, Reward } from "@/lib/types";
import { useRedeem } from "./queries";

interface Props {
  reward: Reward | null;
  balance: number | undefined;
  simulateFailure: boolean;
  onClose: () => void;
}

/** Select → confirm → done. Mount with a `key` per reward so state starts fresh. */
export function RedeemModal({ reward, balance, simulateFailure, onClose }: Props) {
  const redeem = useRedeem();
  const toast = useToast();
  const confirmRef = useRef<HTMLButtonElement>(null);
  const [done, setDone] = useState<Redemption | null>(null);
  // Generated once per dialog: a retry after a timeout reuses it, so the server
  // can recognise the duplicate instead of charging twice.
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  if (!reward) return null;
  // Balance shown here is the pre-confirm figure, captured before the optimistic update.
  const before = redeem.isPending || done ? (balance ?? 0) + reward.cost_coins : (balance ?? 0);
  const after = before - reward.cost_coins;

  function confirm() {
    if (!reward) return;
    redeem.mutate(
      { reward, idempotencyKey, simulateFailure },
      {
        onSuccess: (res) => {
          setDone(res.redemption);
          toast({ tone: "success", title: `${reward.name} redeemed`, message: `${formatCount(reward.cost_coins)} coins used.` });
        },
        onError: (err) => {
          toast({ tone: "error", title: "Redeem didn't go through", message: err.message });
        },
      },
    );
  }

  const error = redeem.error;
  const canRetry = !(error instanceof ApiError && error.isClientError);
  // After a dropped connection we can't know if the server got the request;
  // the idempotency key is what makes "try again" safe in that case.
  const retryHint = !canRetry
    ? ""
    : error instanceof ApiError && error.code === "network_error"
      ? " Trying again is safe: you won't be charged twice."
      : " Your balance hasn't changed, so you can safely try again.";

  return (
    <Modal
      open
      onClose={onClose}
      dismissible={!redeem.isPending}
      title={done ? "You're all set" : `Redeem ${reward.name}?`}
      description={done ? undefined : reward.description}
      initialFocusRef={done ? undefined : confirmRef}
      footer={
        done ? (
          <Button variant="primary" onClick={onClose}>
            Done
          </Button>
        ) : (
          <>
            <Button variant="ghost" onClick={onClose} disabled={redeem.isPending}>
              Cancel
            </Button>
            {(!error || canRetry) && (
              <Button ref={confirmRef} variant="primary" onClick={confirm} loading={redeem.isPending}>
                {error ? "Try again" : `Redeem for ${formatCount(reward.cost_coins)} coins`}
              </Button>
            )}
          </>
        )
      }
    >
      {done ? (
        <Success redemption={done} />
      ) : (
        <div className={styles.confirm}>
          <dl className={styles.summary}>
            <div>
              <dt>Current balance</dt>
              <dd className="num">{formatCount(before)}</dd>
            </div>
            <div>
              <dt>Cost</dt>
              <dd className="num">
                − <Coin size={14} /> {formatCount(reward.cost_coins)}
              </dd>
            </div>
            <div className={styles.total}>
              <dt>Balance after</dt>
              <dd className="num">{formatCount(after)}</dd>
            </div>
          </dl>
          {error && (
            <p className={styles.error} role="alert">
              <IconAlert />
              <span>
                {error.message}
                {retryHint}
              </span>
            </p>
          )}
        </div>
      )}
    </Modal>
  );
}

function Success({ redemption }: { redemption: Redemption }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className={styles.success}>
      <span className={styles.check}>
        <IconCheck width={28} height={28} />
      </span>
      <p>Here&apos;s your code for {redemption.reward_name}:</p>
      <div className={styles.code}>
        <code>{redemption.code}</code>
        <Button
          size="sm"
          variant="ghost"
          iconLeft={copied ? <IconCheck /> : <IconCopy />}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(redemption.code);
              setCopied(true);
            } catch {
              /* clipboard blocked: code is still selectable */
            }
          }}
        >
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <p className={styles.hint}>It&apos;s also saved under Recent redemptions.</p>
    </div>
  );
}
