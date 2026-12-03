import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { content, labCopy, siteCopy } from "@/content/content";
import styles from "../lab.module.css";
import tokens from "./tokens.module.css";

export const metadata: Metadata = {
  title: labCopy.tokensTitle,
  robots: { index: false, follow: false },
};

const colours = ["--bg", "--bg-2", "--ink", "--muted", "--hair", "--red", "--red-deep", "--red-hot"];
const spaces = [1, 2, 3, 4, 5, 6, 8, 12, 16, 24];

const typography = [
  { token: "--type-hero", className: "display", sample: content.event.title },
  { token: "--type-section", className: "display", sample: siteCopy.about },
  { token: "--type-body", className: "", sample: content.about.statement },
  { token: "--type-label", className: "label", sample: siteCopy.baseline },
  { token: "--type-button", className: "label", sample: siteCopy.button },
];

export default function TokensPage() {
  return (
    <main className={styles.lab}>
      <header className={styles.header}>
        <h1 className={`display ${styles.labTitle}`}>{labCopy.tokensTitle}</h1>
      </header>
      <section aria-labelledby="palette" className={tokens.section}>
        <h2 id="palette" className="label">{labCopy.palette}</h2>
        <dl className={tokens.palette}>
          {colours.map((token) => (
            <div className={tokens.swatch} key={token}>
              <dt className={tokens.tokenName}>{token}</dt>
              <dd aria-hidden="true" className={tokens.colour} style={{ backgroundColor: `var(${token})` }} />
              {token === "--red-hot" && <dd className={tokens.note}>{labCopy.shaderOnly}</dd>}
            </div>
          ))}
        </dl>
      </section>
      <section aria-labelledby="type-scale" className={tokens.section}>
        <h2 id="type-scale" className="label">{labCopy.typeScale}</h2>
        <dl className={tokens.typeScale}>
          {typography.map(({ token, className, sample }) => (
            <div key={token} className={tokens.typeRow}>
              <dt className={tokens.tokenName}>{token}</dt>
              <dd className={`${className} ${tokens.typeSample}`} style={{ "--sample-size": `var(${token})` } as CSSProperties}>
                {sample}
              </dd>
            </div>
          ))}
        </dl>
      </section>
      <section aria-labelledby="spacing" className={tokens.section}>
        <h2 id="spacing" className="label">{labCopy.spacing}</h2>
        <dl className={tokens.spaces}>
          {["--gutter", ...spaces.map((step) => `--space-${step}`)].map((token) => (
            <div key={token} className={tokens.spaceRow}>
              <dt className={tokens.tokenName}>{token}</dt>
              <dd className={tokens.spaceSample} style={{ inlineSize: `var(${token})` }} aria-hidden="true" />
            </div>
          ))}
        </dl>
      </section>
    </main>
  );
}
