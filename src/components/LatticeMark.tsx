import { anomalyCell } from "@/gl/targets";

export function LatticeMark({ cols, rows, missing = false }: { cols: number; rows: number; missing?: boolean }) {
  const { col, row } = anomalyCell(cols, rows);
  const step = 28;
  let path = "";
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (x === col && y === row) continue;
    const cx = (x + .5) * step, cy = (y + .5) * step;
    path += `M${cx - 3},${cy}h6M${cx},${cy - 3}v6`;
  }
  const x = (col + .5) * step + 9, y = (row + .5) * step + 9;
  return <svg aria-hidden="true" viewBox={`0 0 ${cols * step} ${rows * step}`} preserveAspectRatio="none">
    <path d={path} fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke" />
    {!missing && <path d={`M${x - 4},${y}h8M${x},${y - 4}v8`} fill="none" stroke="var(--red)" vectorEffect="non-scaling-stroke" />}
  </svg>;
}
