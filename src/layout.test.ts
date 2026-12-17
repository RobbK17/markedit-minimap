import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  barWidth,
  barsFromBlocks,
  deferDocumentDraw,
  isHeadingLine,
  scrollTopForBandTop,
  viewportBand,
} from './layout.ts';

test('defers a document edit even though geometryChanged is also set', () => {
  assert.equal(deferDocumentDraw(true, false), true);
  assert.equal(deferDocumentDraw(true, true), false);
  assert.equal(deferDocumentDraw(false, false), false);
  assert.equal(deferDocumentDraw(false, true), false);
});

test('treats spaced hashes as headings', () => {
  assert.equal(isHeadingLine('# Notes'), true);
  assert.equal(isHeadingLine('### Open questions'), true);
  assert.equal(isHeadingLine('#Notes'), false);
  assert.equal(isHeadingLine('plain'), false);
});

test('scales line width up to the column cap', () => {
  assert.equal(barWidth(0, 50), 0);
  assert.equal(barWidth(48, 50), 25);
  assert.equal(barWidth(96, 50), 50);
  assert.equal(barWidth(400, 50), 50);
});

test('places blocks by document position and merges a shared pixel', () => {
  const bars = barsFromBlocks([
    { top: 0, height: 20, columns: 10, heading: true },
    { top: 20, height: 20, columns: 40, heading: false },
    { top: 40, height: 20, columns: 0, heading: false },
    { top: 60, height: 4, columns: 8, heading: false },
    { top: 61, height: 4, columns: 30, heading: true },
  ], 100, 50);
  assert.equal(bars.length, 3);
  assert.deepEqual(bars[0], { y: 0, height: 10, columns: 10, heading: true });
  assert.deepEqual(bars[1], { y: 10, height: 10, columns: 40, heading: false });
  assert.equal(bars[2].y, 30);
  assert.equal(bars[2].columns, 30);
  assert.equal(bars[2].heading, true);
});

test('moves the band with the scrollbar and keeps a grabbable thumb', () => {
  assert.deepEqual(viewportBand(0, 400, 100, 200), { top: 0, height: 50 });
  assert.deepEqual(viewportBand(300, 400, 100, 200), { top: 150, height: 50 });
  const squeezed = viewportBand(9900, 10000, 100, 200);
  assert.equal(squeezed.height, 10);
  assert.equal(squeezed.top, 190);
  assert.deepEqual(viewportBand(0, 80, 100, 200), { top: 0, height: 200 });
});

test('dragging the band follows the pointer and clamps at the ends', () => {
  assert.equal(scrollTopForBandTop(0, 400, 100, 200), 0);
  assert.equal(scrollTopForBandTop(150, 400, 100, 200), 300);
  assert.equal(scrollTopForBandTop(999, 400, 100, 200), 300);
  assert.equal(scrollTopForBandTop(40, 80, 100, 200), 0);
});
