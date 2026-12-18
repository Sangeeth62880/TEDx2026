import { claimAnomaly } from "./motion";

const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789+/·";
const frameMs = 1000 / 12;

export function scrambleText(node: HTMLElement, text: string, priority: number, frames = 6, redacted = false) {
  const duration = frames * 40;
  let start: number | undefined;
  let timer: ReturnType<typeof setTimeout>;
  let release: (() => void) | undefined;
  let visibility: IntersectionObserver | undefined;

  const settle = () => {
    clearTimeout(timer);
    visibility?.disconnect();
    if (node.textContent !== text) node.textContent = text;
    if (redacted) delete node.dataset.scrambling;
    release?.();
  };
  release = claimAnomaly(priority, settle);
  if (!release) {
    settle();
    return settle;
  }

  const characters = Array.from(text);
  const advance = () => {
    if (document.hidden || !node.isConnected) return settle();
    const now = performance.now();
    start ??= now;
    const elapsed = now - start;
    if (elapsed >= duration) return settle();
    if (redacted) node.dataset.scrambling = "";
    const resolved = Math.floor(characters.length * elapsed / duration);
    node.textContent = characters.map((character, index) => (
      !redacted && (index < resolved || !/[\p{L}\p{N}]/u.test(character))
        ? character
        : alphabet[Math.floor(Math.random() * alphabet.length)]
    )).join("");
    timer = setTimeout(advance, Math.min(frameMs, duration - elapsed));
  };
  visibility = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) settle();
    else if (start === undefined) advance();
  });
  visibility.observe(node);
  // The fixed HUD is already in view when anchor arrival fires. Publish its
  // first frame synchronously so the arrival readout includes the scramble.
  if (node.closest("[data-hud]") && !document.querySelector(".calibration")) advance();
  return settle;
}
