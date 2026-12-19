import { countdownSection as config } from "@/data/countdown";

export const DIGIT_COLS = 5, DIGIT_ROWS = 7;
const shapes = [
  ".###. #...# #...# #...# #...# #...# .###.",
  "..#.. .##.. ..#.. ..#.. ..#.. ..#.. .###.",
  ".###. #...# ....# ...#. ..#.. .#... #####",
  ".###. #...# ....# ..##. ....# #...# .###.",
  "...#. ..##. .#.#. #..#. ##### ...#. ...#.",
  "##### #.... ####. ....# ....# #...# .###.",
  ".###. #.... #.... ####. #...# #...# .###.",
  "##### ....# ...#. ...#. ..#.. ..#.. ..#..",
  ".###. #...# #...# .###. #...# #...# .###.",
  ".###. #...# #...# .#### ....# ....# .###.",
];
/** Dot-matrix digits 0 to 9, 35 flags each, row by row. */
export const digitFont = Uint8Array.from(shapes.join("").replaceAll(" ", ""), cell => Number(cell === "#"));

export type DigitLayout = {
  cols: number;
  rows: number;
  mask: number;
  marginX: number;
  marginY: number;
  /** Top-left cell of each digit, in reading order. */
  digits: { col: number; row: number }[];
  /** Per unit: the centre column of its digits and the row under them. */
  groups: { center: number; below: number }[];
};

/** DD HH MM SS on one line, or DD HH over MM SS. A third day digit widens its group and the grid with it. */
export function digitLayout(dayDigits: number, stacked: boolean): DigitLayout {
  const { digitGap, groupGap } = config.grid;
  const { marginX, marginY, mask } = stacked ? config.grid.stacked : config.grid.wide;
  const counts = [dayDigits, 2, 2, 2];
  const lines = stacked ? [[0, 1], [2, 3]] : [[0, 1, 2, 3]];
  const groupWidth = (group: number) => counts[group] * (DIGIT_COLS + digitGap) - digitGap;
  const widths = lines.map(line => line.reduce((sum, group) => sum + groupWidth(group), (line.length - 1) * groupGap));
  const cols = Math.max(...widths) + marginX * 2;
  const digits: DigitLayout["digits"] = [], groups: DigitLayout["groups"] = [];
  lines.forEach((line, at) => {
    const row = marginY + at * (DIGIT_ROWS + config.grid.stacked.rowGap);
    let col = Math.floor((cols - widths[at]) / 2);
    for (const group of line) {
      const width = groupWidth(group);
      for (let i = 0; i < counts[group]; i++) digits.push({ col: col + i * (DIGIT_COLS + digitGap), row });
      groups.push({ center: col + width / 2, below: row + DIGIT_ROWS });
      col += width + groupGap;
    }
  });
  const rows = marginY * 2 + lines.length * DIGIT_ROWS + (lines.length - 1) * config.grid.stacked.rowGap;
  return { cols, rows, mask, marginX, marginY, digits, groups };
}
