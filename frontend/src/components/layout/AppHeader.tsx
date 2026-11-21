"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import styles from "./AppHeader.module.css";
import { CoinBalance, CoinBalanceFallback } from "@/features/rewards/CoinBalance";

const NAV = [
  { href: "/", label: "Dashboard" },
  { href: "/rewards", label: "Rewards" },
];

export function AppHeader() {
  const pathname = usePathname();
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href="/" className={styles.brand} aria-label="Paylark home">
          <span className={styles.logo} aria-hidden>
            <svg viewBox="0 0 24 24" width="18" height="18">
              <path d="M5 13.5 9.5 18 19 6.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className={styles.wordmark}>Paylark</span>
        </Link>
        <nav aria-label="Main" className={styles.nav}>
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={styles.link} aria-current={pathname === n.href ? "page" : undefined}>
              {n.label}
            </Link>
          ))}
        </nav>
        <Suspense fallback={<CoinBalanceFallback />}>
          <CoinBalance />
        </Suspense>
      </div>
    </header>
  );
}
