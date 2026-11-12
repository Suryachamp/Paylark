"use client";

import { use, useState } from "react";
import { browser } from "react-dom";
import styles from "./RewardsView.module.css";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { Coin } from "@/components/ui/Icons";
import { formatCount, formatDateTime } from "@/lib/format";
import type { Reward } from "@/lib/types";
import { useRedemptions, useRewards, useWallet } from "./queries";
import { RewardCard } from "./RewardCard";
import { RedeemModal } from "./RedeemModal";

export function RewardsView() {
  // Wallet and catalogue come from the client query cache; see CoinBalance.
  use(browser("Rewards are read from the client-side query cache."));
  const wallet = useWallet();
  const rewards = useRewards();
  const [selected, setSelected] = useState<Reward | null>(null);
  const [simulateFailure, setSimulateFailure] = useState(false);

  return (
    <div className={styles.page}>
      <section className={styles.hero} aria-labelledby="balance-title">
        <div>
          <h1 id="balance-title" className={styles.heroLabel}>
            Your coins
          </h1>
          <p className={`num ${styles.balance}`}>
            <Coin size={32} />
            {wallet.isPending ? <Skeleton width={160} height={40} /> : wallet.isError ? "—" : formatCount(wallet.data.balance)}
          </p>
          <p className={styles.rule}>1 coin for every ₹100 of successful payments, up to 200 coins per payment.</p>
        </div>
        {wallet.data && (
          <dl className={styles.stats}>
            <div>
              <dt>Earned</dt>
              <dd className="num">{formatCount(wallet.data.lifetime_earned)}</dd>
            </div>
            <div>
              <dt>Redeemed</dt>
              <dd className="num">{formatCount(wallet.data.lifetime_redeemed)}</dd>
            </div>
          </dl>
        )}
      </section>

      <section aria-labelledby="catalogue-title">
        <div className={styles.sectionHead}>
          <h2 id="catalogue-title" className={styles.sectionTitle}>
            Rewards
          </h2>
          <label className={styles.demo}>
            <input type="checkbox" checked={simulateFailure} onChange={(e) => setSimulateFailure(e.target.checked)} />
            <span>
              Simulate a failed redeem <span className={styles.demoHint}>(demo of rollback)</span>
            </span>
          </label>
        </div>
        {rewards.isError ? (
          <p className={styles.error} role="alert">
            Couldn&apos;t load rewards: {rewards.error.message}
          </p>
        ) : (
          <div className={styles.grid}>
            {rewards.isPending
              ? Array.from({ length: 6 }, (_, i) => <Skeleton key={i} height={280} />)
              : rewards.data.map((r) => (
                  <RewardCard key={r.id} reward={r} balance={wallet.data?.balance} onRedeem={() => setSelected(r)} />
                ))}
          </div>
        )}
      </section>

      <RedemptionHistory />

      <RedeemModal
        key={selected?.id ?? "none"}
        reward={selected}
        balance={wallet.data?.balance}
        simulateFailure={simulateFailure}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}

function RedemptionHistory() {
  const { data, isPending, isError } = useRedemptions();
  return (
    <Card aria-labelledby="history-title">
      <CardHeader titleId="history-title" title="Recent redemptions" />
      <CardBody>
        {isPending ? (
          <Skeleton height={48} />
        ) : isError ? (
          <p className={styles.muted}>Couldn&apos;t load your redemption history.</p>
        ) : data.length === 0 ? (
          <p className={styles.muted}>Nothing redeemed yet. Your codes will show up here.</p>
        ) : (
          <ul className={styles.history}>
            {data.map((r) => (
              <li key={r.id}>
                <div>
                  <p className={styles.historyName}>{r.reward_name}</p>
                  <p className={styles.muted}>{formatDateTime(r.created_at)}</p>
                </div>
                <code className={styles.code}>{r.code}</code>
                <span className={`num ${styles.spent}`}>−{formatCount(r.cost_coins)}</span>
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}

export function RewardsFallback() {
  return (
    <div className={styles.page} aria-busy>
      <Skeleton height={150} />
      <div className={styles.grid}>
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} height={280} />
        ))}
      </div>
    </div>
  );
}
