export function LatticeMark({ cols, rows }: { cols: number; rows: number }) {
  const step = 28;
  let path = "";
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const cx = (x + .5) * step, cy = (y + .5) * step;
    path += `M${cx - 3},${cy}h6M${cx},${cy - 3}v6`;
  }
  return <svg aria-hidden="true" viewBox={`0 0 ${cols * step} ${rows * step}`} preserveAspectRatio="none">
    <path d={path} fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke" />
  </svg>;
}
