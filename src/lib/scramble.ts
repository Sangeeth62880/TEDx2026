import { claimAnomaly } from "./motion";

const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789+/·";
const frameMs = 40;

export function scrambleText(node: HTMLElement, text: string, priority: number, frames = 6, redacted = false) {
  let frame = 0;
  let timer: ReturnType<typeof setTimeout>;
  let release: (() => void) | undefined;

  const settle = () => {
    clearTimeout(timer);
    node.textContent = text;
    if (redacted) delete node.dataset.scrambling;
    release?.();
  };
  release = claimAnomaly(priority, settle);
  if (!release) {
    settle();
    return settle;
  }

  if (redacted) node.dataset.scrambling = "";
  const characters = Array.from(text);
  const advance = () => {
    if (frame === frames) return settle();
    const resolved = Math.floor(characters.length * frame / frames);
    node.textContent = characters.map((character, index) => (
      !redacted && (index < resolved || !/[\p{L}\p{N}]/u.test(character))
        ? character
        : alphabet[Math.floor(Math.random() * alphabet.length)]
    )).join("");
    frame++;
    timer = setTimeout(advance, frameMs);
  };
  advance();
  return settle;
}
