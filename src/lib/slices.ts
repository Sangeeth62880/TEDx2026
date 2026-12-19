/** Lets the browser paint and take input before the work goes on. */
export const breathe = () => new Promise<void>(resolve => { setTimeout(resolve); });

/** Runs a generator's steps in tasks of about `budget` ms each. The result is the same as running it at once. */
export async function inSlices<T>(steps: Generator<void, T>, budget = 6) {
  let until = performance.now() + budget;
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
    if (performance.now() < until) continue;
    await breathe();
    until = performance.now() + budget;
  }
}

export function atOnce<T>(steps: Generator<void, T>) {
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}
