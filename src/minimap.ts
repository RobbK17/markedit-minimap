import { type Extension } from '@codemirror/state';
import { EditorView, ViewPlugin, type ViewUpdate } from '@codemirror/view';
import {
  barWidth,
  barsFromBlocks,
  deferDocumentDraw,
  isHeadingLine,
  scrollTopForBandTop,
  viewportBand,
  type Band,
  type DrawnBar,
  type SourceBlock,
} from './layout';
import { MINIMAP_WIDTH } from './theme';

const PAD_X = 4;
const SYNC_LINE_LIMIT = 5_000;

type Ink = {
  text: string;
  heading: string;
  band: string;
  bandEdge: string;
};

function inkFor(view: EditorView): Ink {
  if (view.state.facet(EditorView.darkTheme)) {
    return { text: '#5c5c5c', heading: '#4fc1ff', band: 'rgba(79, 193, 255, 0.16)', bandEdge: '#4fc1ff' };
  }
  return { text: '#b4b4b4', heading: '#007acc', band: 'rgba(0, 122, 204, 0.14)', bandEdge: '#007acc' };
}

function sizeCanvas(canvas: HTMLCanvasElement): CanvasRenderingContext2D | null {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (width <= 0 || height <= 0) return null;
  const dpr = window.devicePixelRatio || 1;
  const pixelWidth = Math.max(1, Math.round(width * dpr));
  const pixelHeight = Math.max(1, Math.round(height * dpr));
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  return context;
}

function blocksIn(view: EditorView): SourceBlock[] {
  const doc = view.state.doc;
  const blocks: SourceBlock[] = [];
  for (let number = 1; number <= doc.lines; number += 1) {
    const line = doc.line(number);
    const block = view.lineBlockAt(line.from);
    const text = line.text;
    blocks.push({
      top: block.top,
      height: Math.max(1, block.height),
      columns: text.trim() ? text.length : 0,
      heading: isHeadingLine(text),
    });
  }
  return blocks;
}

class Minimap {
  private readonly dom: HTMLElement;
  private readonly content: HTMLCanvasElement;
  private readonly shade: HTMLCanvasElement;
  private readonly resize: ResizeObserver;
  private frame = 0;
  private docTimer = 0;
  private dragging = false;
  private grab = 0;
  private dark: boolean;

  constructor(private readonly view: EditorView) {
    this.dom = document.createElement('div');
    this.dom.className = 'cm-minimap';
    this.dom.setAttribute('role', 'scrollbar');
    this.dom.setAttribute('aria-label', 'Minimap');
    this.dom.setAttribute('aria-orientation', 'vertical');
    this.dom.setAttribute('aria-valuemin', '0');
    this.dom.setAttribute('aria-valuemax', '100');
    this.dom.style.width = `${MINIMAP_WIDTH}px`;

    this.content = document.createElement('canvas');
    this.shade = document.createElement('canvas');
    this.dom.append(this.content, this.shade);
    view.dom.append(this.dom);

    view.scrollDOM.addEventListener('scroll', this.onScroll, { passive: true });
    this.dom.addEventListener('pointerdown', this.onPointerDown);
    this.dom.addEventListener('pointermove', this.onPointerMove);
    this.dom.addEventListener('pointerup', this.onPointerUp);
    this.dom.addEventListener('pointercancel', this.onPointerUp);
    this.dom.addEventListener('wheel', this.onWheel, { passive: false });

    this.resize = new ResizeObserver(this.onResize);
    this.resize.observe(view.scrollDOM);
    this.resize.observe(view.dom);
    this.dark = view.state.facet(EditorView.darkTheme);
    this.frame = requestAnimationFrame(() => this.redraw());
  }

  update(update: ViewUpdate) {
    const dark = update.state.facet(EditorView.darkTheme);
    const themeChanged = dark !== this.dark;
    this.dark = dark;
    if (update.docChanged || update.geometryChanged || themeChanged) {
      this.redraw(deferDocumentDraw(update.docChanged, themeChanged));
    } else if (update.viewportChanged) {
      this.drawBand();
    }
  }

  destroy() {
    cancelAnimationFrame(this.frame);
    clearTimeout(this.docTimer);
    this.view.scrollDOM.removeEventListener('scroll', this.onScroll);
    this.dom.removeEventListener('pointerdown', this.onPointerDown);
    this.dom.removeEventListener('pointermove', this.onPointerMove);
    this.dom.removeEventListener('pointerup', this.onPointerUp);
    this.dom.removeEventListener('pointercancel', this.onPointerUp);
    this.dom.removeEventListener('wheel', this.onWheel);
    this.resize.disconnect();
    this.dom.remove();
  }

  private readonly onResize = () => {
    this.redraw();
  };

  private readonly onScroll = () => {
    this.place();
    this.drawBand();
  };

  private readonly redraw = (deferDocument = false) => {
    this.place();
    this.scheduleDocument(deferDocument);
    this.drawBand();
  };

  private scheduleDocument(defer: boolean) {
    const heavy = this.view.state.doc.lines > SYNC_LINE_LIMIT;
    if (defer && heavy) {
      clearTimeout(this.docTimer);
      this.docTimer = window.setTimeout(() => this.drawDocument(), 150);
      return;
    }
    clearTimeout(this.docTimer);
    this.drawDocument();
  }

  private place() {
    const editor = this.view.dom.getBoundingClientRect();
    const scroller = this.view.scrollDOM.getBoundingClientRect();
    this.dom.style.top = `${scroller.top - editor.top}px`;
    this.dom.style.height = `${scroller.height}px`;
  }

  private metrics() {
    const scroller = this.view.scrollDOM;
    return {
      scrollTop: scroller.scrollTop,
      scrollHeight: scroller.scrollHeight,
      clientHeight: scroller.clientHeight,
      minimapHeight: this.dom.clientHeight,
    };
  }

  private band(): Band {
    const metrics = this.metrics();
    return viewportBand(metrics.scrollTop, metrics.scrollHeight, metrics.clientHeight, metrics.minimapHeight);
  }

  private drawDocument() {
    const context = sizeCanvas(this.content);
    if (!context) return;
    const width = this.content.clientWidth;
    const height = this.content.clientHeight;
    context.clearRect(0, 0, width, height);
    const contentWidth = Math.max(0, width - PAD_X * 2);
    const scrollHeight = Math.max(this.view.scrollDOM.scrollHeight, this.view.contentHeight);
    const bars = barsFromBlocks(blocksIn(this.view), scrollHeight, height);
    const ink = inkFor(this.view);
    for (const bar of bars) this.fillBar(context, bar, contentWidth, ink);
  }

  private fillBar(context: CanvasRenderingContext2D, bar: DrawnBar, contentWidth: number, ink: Ink) {
    const width = barWidth(bar.columns, contentWidth);
    if (width <= 0) return;
    context.fillStyle = bar.heading ? ink.heading : ink.text;
    context.fillRect(PAD_X, bar.y, width, Math.max(1, bar.height * 0.72));
  }

  private drawBand() {
    const context = sizeCanvas(this.shade);
    if (!context) return;
    const width = this.shade.clientWidth;
    const height = this.shade.clientHeight;
    context.clearRect(0, 0, width, height);
    const band = this.band();
    if (band.height <= 0) return;
    const ink = inkFor(this.view);
    context.fillStyle = ink.band;
    context.fillRect(0, band.top, width, band.height);
    context.strokeStyle = ink.bandEdge;
    context.lineWidth = 1;
    context.strokeRect(0.5, band.top + 0.5, width - 1, Math.max(1, band.height - 1));
    const metrics = this.metrics();
    const maxScroll = Math.max(0, metrics.scrollHeight - metrics.clientHeight);
    const ratio = maxScroll === 0 ? 0 : metrics.scrollTop / maxScroll;
    this.dom.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
  }

  private localY(event: PointerEvent): number {
    return event.clientY - this.dom.getBoundingClientRect().top;
  }

  private applyPointer(pointerY: number) {
    const metrics = this.metrics();
    this.view.scrollDOM.scrollTop = scrollTopForBandTop(
      pointerY - this.grab,
      metrics.scrollHeight,
      metrics.clientHeight,
      metrics.minimapHeight,
    );
  }

  private readonly onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    this.dom.setPointerCapture(event.pointerId);
    this.dragging = true;
    const y = this.localY(event);
    const band = this.band();
    const inside = y >= band.top && y <= band.top + band.height;
    this.grab = inside ? y - band.top : band.height / 2;
    this.applyPointer(y);
    this.view.focus();
  };

  private readonly onPointerMove = (event: PointerEvent) => {
    if (!this.dragging) return;
    this.applyPointer(this.localY(event));
  };

  private readonly onPointerUp = (event: PointerEvent) => {
    if (!this.dragging) return;
    this.dragging = false;
    if (this.dom.hasPointerCapture(event.pointerId)) this.dom.releasePointerCapture(event.pointerId);
  };

  private readonly onWheel = (event: WheelEvent) => {
    event.preventDefault();
    event.stopPropagation();
    this.view.scrollDOM.scrollTop += event.deltaY;
  };
}

export const documentMinimap: Extension = ViewPlugin.fromClass(Minimap);
