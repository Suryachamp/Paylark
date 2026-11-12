import styles from "./RewardCard.module.css";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Coin, IconGift, IconPlane, IconWallet } from "@/components/ui/Icons";
import { formatCount, formatINR } from "@/lib/format";
import type { Reward } from "@/lib/types";

const KIND = {
  voucher: { label: "Voucher", icon: <IconGift width={20} height={20} /> },
  cashback: { label: "Cashback", icon: <IconWallet width={20} height={20} /> },
  perk: { label: "Experience", icon: <IconPlane width={20} height={20} /> },
} as const;

export function RewardCard({ reward, balance, onRedeem }: { reward: Reward; balance?: number; onRedeem: () => void }) {
  const known = balance !== undefined;
  const affordable = known && balance >= reward.cost_coins;
  const progress = known ? Math.min(100, (balance / reward.cost_coins) * 100) : 0;
  const kind = KIND[reward.kind];

  return (
    <article className={styles.card} aria-labelledby={`reward-${reward.id}`}>
      <div className={styles.top}>
        <span className={styles.icon} data-kind={reward.kind}>
          {kind.icon}
        </span>
        <Badge tone="neutral">{kind.label}</Badge>
      </div>
      <h3 id={`reward-${reward.id}`} className={styles.name}>
        {reward.name}
      </h3>
      <p className={styles.description}>{reward.description}</p>
      <p className={styles.worth}>Worth {formatINR(reward.value_inr, { whole: true })}</p>

      <div className={styles.footer}>
        <p className={`num ${styles.cost}`}>
          <Coin size={18} /> {formatCount(reward.cost_coins)}
        </p>
        {known && !affordable && (
          <div className={styles.progress}>
            <div
              className={styles.track}
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={reward.cost_coins}
              aria-valuenow={balance}
              aria-label={`Progress towards ${reward.name}`}
            >
              <span style={{ width: `${progress}%` }} />
            </div>
            <span className={styles.short}>{formatCount(reward.cost_coins - balance)} more coins needed</span>
          </div>
        )}
        <Button
          variant={affordable ? "primary" : "secondary"}
          block
          onClick={onRedeem}
          disabled={!affordable}
          aria-describedby={`reward-${reward.id}`}
        >
          {!known ? "Loading…" : affordable ? "Redeem" : "Not enough coins"}
        </Button>
      </div>
    </article>
  );
}
