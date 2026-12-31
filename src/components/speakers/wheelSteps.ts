import { speakersSection } from "@/data/speakers";

const { wheel: config } = speakersSection;
/** Share of a slice around a rest position that still counts as resting there. The snap uses the same free zone. */
const FREE = .08;

type Hold = { start: number; end: number };
type Gesture = {
  dir: number;
  began: number;
  /** Where it began, in document px. */
  from: number;
  last: number;
  /** Document px this gesture may not pass. */
  limit: number;
  /** It began outside the hold and has not entered yet. */
  outside: boolean;
  /** A fling that is on its way through. */
  passing: boolean;
  /** When it first reached the limit. */
  held?: number;
  /** Speeds in px per ms. `floor` is the lowest one once the gesture has begun to fade. */
  peak: number;
  floor?: number;
};

/**
 * One wheel gesture, one speaker. A gesture is a run of wheel events without a pause, so a trackpad's momentum belongs to
 * the swipe that caused it. The gate only shortens a gesture that would go further than the next speaker; where the page
 * then rests is still the snap's decision. Beyond the first and the last speaker nothing is held back.
 */
export function createWheelSteps(count: number, hold: Hold) {
  const last = count - 1;
  let gesture: Gesture | undefined;
  let recent: { time: number; size: number }[] = [];

  const positionOf = (index: number) => hold.start + index / last * (hold.end - hold.start);

  /** The speaker the page is on, or on its way to when it still moves in `heading`. */
  function speakerAt(target: number, heading: number) {
    const at = (target - hold.start) / (hold.end - hold.start) * last, base = Math.floor(at + 1e-3), part = at - base;
    return base + Number(heading < 0 ? part > 1 - FREE : part > FREE);
  }
  function limitFor(dir: number, target: number, heading: number) {
    if (dir > 0 ? target >= hold.end - 2 : target <= hold.start + 2) return dir * Infinity;
    if (dir > 0 ? target < hold.start - 2 : target > hold.end + 2) return dir > 0 ? hold.start : hold.end;
    return positionOf(Math.min(last, Math.max(0, speakerAt(target, heading) + dir)));
  }
  function begin(dir: number, target: number, time: number, speed: number) {
    gesture = {
      dir, began: time, from: target, last: time, peak: speed, passing: false,
      limit: limitFor(dir, target, gesture?.dir ?? dir),
      outside: dir > 0 ? target < hold.start - 2 : target > hold.end + 2,
    };
  }

  /** Takes a wheel step and the position the page is easing to. Returns the part of the step that may go through. */
  return (delta: number, target: number, time: number) => {
    const dir = Math.sign(delta);
    if (!gesture || dir !== gesture.dir || time - gesture.last > config.pauseMs) recent = [];
    recent.push({ time, size: Math.abs(delta) });
    recent = recent.filter(step => time - step.time < config.windowMs);
    const speed = recent.reduce((sum, step) => sum + step.size, 0) / config.windowMs;

    if (!gesture || dir !== gesture.dir || time - gesture.last > config.pauseMs) begin(dir, target, time, speed);
    else {
      const pushed = gesture.floor !== undefined && speed > gesture.floor * config.push + .25;
      // Momentum fades; a wheel that keeps turning does not, and goes on after a beat on this speaker.
      const steady = gesture.held !== undefined && time - gesture.held > config.sustainMs && gesture.floor === undefined;
      if (pushed || steady) begin(dir, target, time, speed);
    }
    const now = gesture!;
    now.last = time;
    now.peak = Math.max(now.peak, speed);
    if (now.floor !== undefined) now.floor = Math.min(now.floor, speed);
    else if (speed < now.peak * .5 && time - now.began > config.windowMs) now.floor = speed;

    const next = target + delta;
    const beyond = (position: number) => (next - position) * dir > 0;
    if (now.outside && beyond(now.limit)) {
      now.outside = false;
      // Only a fling that has come further than the section is long, and is not fading, clears it. Any other would run
      // out inside and skip speakers, so it stops here instead.
      now.passing = speed >= config.flingPxPerMs && speed > now.peak * .8 && Math.abs(target - now.from) > hold.end - hold.start;
    }
    if (now.passing) {
      if (speed >= config.flingPxPerMs || beyond(dir > 0 ? hold.end : hold.start)) return delta;
      // It ran out inside the section, so it rests at the next speaker like any other gesture.
      now.passing = false;
      now.limit = limitFor(dir, target, dir);
    }
    if (!beyond(now.limit)) return delta;
    now.held ??= time;
    // Never backwards, should the page already be past the limit.
    return dir * Math.max(0, (now.limit - target) * dir);
  };
}
