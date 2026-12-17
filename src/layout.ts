/** Columns that fill the width of the map. Longer lines stay at full width. */
export const COLUMN_CAP = 96;

/** Smallest thumb, so a long document can still be grabbed. */
const MIN_BAND = 10;

export type Band = {
  top: number;
  height: number;
};

export type SourceBlock = {
  top: number;
  height: number;
  columns: number;
  heading: boolean;
};

export type DrawnBar = {
  y: number;
  height: number;
  columns: number;
  heading: boolean;
};

const ATX = /^ {0,3}#{1,6}(?:[ \t]|$)/;

/**
 * Document edits should wait before the map is redrawn.
 * `geometryChanged` is also true whenever `docChanged` is true, so it cannot be used to detect a resize.
 */
export function deferDocumentDraw(docChanged: boolean, themeChanged: boolean): boolean {
  return docChanged && !themeChanged;
}

export function isHeadingLine(text: string): boolean {
  return ATX.test(text);
}

/** Visual width of one line mark. Blank lines return 0. */
export function barWidth(columns: number, contentWidth: number): number {
  if (columns <= 0 || contentWidth <= 0) return 0;
  const ratio = Math.min(1, columns / COLUMN_CAP);
  return Math.max(2, ratio * contentWidth);
}

/**
 * Line marks in minimap pixels. `block.top` is a document y position.
 * Marks that land on the same pixel collapse into one bar.
 */
export function barsFromBlocks(
  blocks: readonly SourceBlock[],
  scrollHeight: number,
  minimapHeight: number,
): DrawnBar[] {
  if (minimapHeight <= 0 || scrollHeight <= 0 || blocks.length === 0) return [];
  const scale = minimapHeight / scrollHeight;
  const bars: DrawnBar[] = [];
  for (const block of blocks) {
    if (block.columns <= 0 && !block.heading) continue;
    const y = block.top * scale;
    const height = Math.max(1, block.height * scale);
    const pixel = Math.floor(y);
    const last = bars[bars.length - 1];
    if (last && Math.floor(last.y) === pixel) {
      last.columns = Math.max(last.columns, block.columns);
      last.heading = last.heading || block.heading;
      const bottom = Math.max(last.y + last.height, y + height);
      last.height = bottom - last.y;
      continue;
    }
    bars.push({ y, height, columns: block.columns, heading: block.heading });
  }
  return bars;
}

/** The shaded viewport. Its travel matches the editor scrollbar. */
export function viewportBand(
  scrollTop: number,
  scrollHeight: number,
  clientHeight: number,
  minimapHeight: number,
): Band {
  if (minimapHeight <= 0) return { top: 0, height: 0 };
  const span = Math.max(scrollHeight, clientHeight, 1);
  let height = Math.min(minimapHeight, (Math.max(0, clientHeight) / span) * minimapHeight);
  if (height < MIN_BAND) height = Math.min(minimapHeight, MIN_BAND);
  const maxScroll = Math.max(0, scrollHeight - clientHeight);
  const travel = Math.max(0, minimapHeight - height);
  const top = maxScroll === 0 || travel === 0 ? 0 : (Math.max(0, scrollTop) / maxScroll) * travel;
  return { top, height };
}

/** Scroll offset that puts `bandTop` at the top of the shaded band. */
export function scrollTopForBandTop(
  bandTop: number,
  scrollHeight: number,
  clientHeight: number,
  minimapHeight: number,
): number {
  const maxScroll = Math.max(0, scrollHeight - clientHeight);
  const { height } = viewportBand(0, scrollHeight, clientHeight, minimapHeight);
  const travel = Math.max(0, minimapHeight - height);
  if (maxScroll === 0 || travel === 0) return 0;
  const top = Math.max(0, Math.min(travel, bandTop));
  return (top / travel) * maxScroll;
}
