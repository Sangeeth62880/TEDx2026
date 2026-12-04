type TeamCursorHit = {
  target: HTMLElement | null;
  hint?: string;
  rect?: { x: number; y: number; width: number; height: number };
};

type HitTest = (x: number, y: number) => TeamCursorHit | undefined;

export const teamCursor: { wall?: HitTest; overlay?: HitTest } = {};
