import { OpeningPlayer } from "./opening-player";

// Run before the portrait is parsed so a late module never takes a visible image away.
const armBeforePaint = `(() => {
  const layer = document.currentScript.parentElement;
  try {
    const navigation = performance.getEntriesByType("navigation")[0];
    if (location.hash || scrollY || document.visibilityState !== "visible" ||
        navigation?.type === "back_forward" || matchMedia("(prefers-reduced-motion: reduce)").matches ||
        navigator.connection?.saveData || sessionStorage.getItem("tedxcusat:opened")) return;
    sessionStorage.setItem("tedxcusat:opened", "1");
    layer.dataset.openingDeadline = String(performance.now() + 480);
    layer.dataset.opening = "pending";
    setTimeout(() => {
      if (layer.dataset.opening === "pending") delete layer.dataset.opening;
      delete layer.dataset.openingDeadline;
    }, 480);
  } catch {}
})();`;

export function HeroOpening({ mark, cutout, label }: { mark: string; cutout: string; label: string }) {
  return (
    <div className="hero-opening" suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: armBeforePaint }} />
      <OpeningPlayer mark={mark} cutout={cutout} />
      <a className="opening-skip" href="#title">{label}</a>
    </div>
  );
}
