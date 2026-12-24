"use client";

import { useCallback, useEffect, useState } from "react";
import type { CouponEntry } from "@/lib/couponLeaderboard";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { PrimaryButton } from "./global/PrimaryButton";
import { SliceReveal } from "./global/TextEffects";
import styles from "./ambassador.module.css";

/** Coupon sales only, entered by staff. It shares the ambassador portals' styles, not their data. */
export function CouponLeaderboard() {
  const [entries, setEntries] = useState<CouponEntry[] | "loading" | "error">("loading");

  const load = useCallback(async () => {
    setEntries("loading");
    try {
      const response = await fetch("/api/coupons", { cache: "no-store" });
      const payload = await response.json();
      setEntries(response.ok && payload.ok ? payload.entries : "error");
    } catch {
      setEntries("error");
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  return (
    <>
      <div className={styles.ground} aria-hidden="true" />
      <SiteHeader coupons />
      <main className={styles.page}>
        <section id="coupons" data-route-entry tabIndex={-1} className={styles.section} aria-labelledby="coupons-title">
          <div className={`label ${styles.eyebrowRow}`}>
            <span>LEADERBOARD</span>
          </div>
          <SliceReveal as="h1" text="COUPONS" id="coupons-title" className={styles.title} />
          <div className={styles.contentWrap}>
            <div className={styles.panel} aria-live="polite" aria-busy={entries === "loading"}>
              {entries === "loading" ? (
                <p className={styles.panelSub}>Loading the leaderboard…</p>
              ) : entries === "error" ? (
                <>
                  <p className={styles.panelSub}>The leaderboard is unavailable right now.</p>
                  <div className={styles.actionsRow}>
                    <PrimaryButton onClick={() => void load()}>Retry</PrimaryButton>
                  </div>
                </>
              ) : entries.length === 0 ? (
                <p className={styles.panelSub}>No coupons sold yet.</p>
              ) : (
                <table className={`${styles.leaderboard} ${styles.couponBoard}`}>
                  <thead className="label">
                    <tr><th scope="col">Rank</th><th scope="col">Name</th><th scope="col">Books</th><th scope="col">Sold</th></tr>
                  </thead>
                  <tbody>
                    {entries.map((row, index) => (
                      <tr key={index} data-first={row.rank === 1 || undefined}>
                        <td className="label">{String(row.rank).padStart(2, "0")}</td>
                        <td>{row.name}</td>
                        <td>{row.books}</td>
                        <td className="display">{row.sold}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </section>
        <SiteFooter coupons />
      </main>
    </>
  );
}
