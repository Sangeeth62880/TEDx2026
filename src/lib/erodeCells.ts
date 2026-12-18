export function erodeCells(width: number, height: number, originX: number, originY: number, size: number, travel: number, jitter: number, source?: Pick<DOMRect, "left" | "right" | "top" | "bottom">) {
  const distanceAt = source
    ? (x: number, y: number) => Math.hypot(Math.max(source.left - x, x - source.right, 0), Math.max(source.top - y, y - source.bottom, 0))
    : (x: number, y: number) => Math.hypot(x - originX, y - originY);
  const maxDistance = Math.max(distanceAt(0, 0), distanceAt(width, 0), distanceAt(0, height), distanceAt(width, height)) || 1;
  const rows = [];
  for (let y = 0; y < height; y += size) {
    const cells = [];
    const h = Math.min(size, height - y);
    for (let x = 0; x < width; x += size) {
      const w = Math.min(size, width - x);
      const distance = distanceAt(x + w / 2, y + h / 2);
      cells.push({ x, w, delay: distance / maxDistance * travel + Math.random() * jitter });
    }
    rows.push({ y, h, cells });
  }
  return rows;
}

export function cellPath(rows: ReturnType<typeof erodeCells>, show: (delay: number) => boolean) {
  let path = "";
  for (const { y, h, cells } of rows) {
    let start = -1, end = 0;
    for (const { x, w, delay } of cells) {
      if (show(delay)) {
        if (start < 0) start = x;
        end = x + w;
      } else if (start >= 0) {
        path += `M${start} ${y}h${end - start}v${h}h${start - end}Z`;
        start = -1;
      }
    }
    if (start >= 0) path += `M${start} ${y}h${end - start}v${h}h${start - end}Z`;
  }
  return path ? `path("${path}")` : "inset(100%)";
}

// A full-screen wipe can share the cell timings while drawing each row as one
// span. Joining the stair-step outline keeps the compositor's clip small.
export function radialCellPath(rows: ReturnType<typeof erodeCells>, threshold: number) {
  const left: string[] = [], right: string[] = [];
  for (const { y, h, cells } of rows) {
    const start = cells.find(cell => cell.delay < threshold);
    const end = cells.findLast(cell => cell.delay < threshold);
    if (!start || !end) continue;
    left.push(`${start.x}px ${y}px,${start.x}px ${y + h}px`);
    right.push(`${end.x + end.w}px ${y + h}px,${end.x + end.w}px ${y}px`);
  }
  return left.length ? `polygon(${left.join(",")},${right.reverse().join(",")})` : "inset(100%)";
}
