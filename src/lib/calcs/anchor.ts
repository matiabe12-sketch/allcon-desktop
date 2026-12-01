import { newId } from "./document";
import type { Region } from "./types";

// A reference note tied to its math line (TextRegion.anchor): the worksheet keeps the note's
// first line on that math's baseline, as if both were typed on one line with spaces between.

/** A region moved with these others: a note moved without its math stays where it's put. */
export function moveWith<R extends Region>(r: R, moving: ReadonlySet<string>): R {
  if (r.kind !== "text" || !r.anchor || moving.has(r.anchor)) return r;
  const { anchor, ...rest } = r;
  void anchor;
  return rest as R;
}

/** Copies of regions with new ids; a copied note keeps its tie only to its copied math. */
export function copyRegions<R extends Region>(items: R[], place: (r: R) => { x: number; y: number }): R[] {
  const ids = new Map(items.map((r) => [r.id, newId()]));
  return items.map((r) => {
    const copy = { ...r, id: ids.get(r.id)!, ...place(r) };
    if (copy.kind !== "text" || !copy.anchor) return copy;
    const to = ids.get(copy.anchor);
    if (to) return { ...copy, anchor: to };
    const { anchor, ...rest } = copy;
    void anchor;
    return rest as R;
  });
}

/** The first glyph's baseline (screen px) of a drawn region, or null when it shows no text.
 * `scale` is the zoom the region is drawn at. */
export function firstBaseline(el: Element, scale = 1): number | null {
  const walker = el.ownerDocument.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (n) => ((n as Text).data.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP) });
  const node = walker.nextNode() as Text | null;
  if (!node?.parentElement) return null;
  const i = node.data.search(/\S/);
  const range = el.ownerDocument.createRange();
  range.setStart(node, i);
  range.setEnd(node, i + 1);
  const box = range.getBoundingClientRect();
  if (!box.height) return null;
  // The glyph box runs from the font's ascent to its descent; the baseline sits about a fifth of
  // the font size above the box's bottom (the fonts used here).
  return box.bottom - 0.21 * parseFloat(getComputedStyle(node.parentElement).fontSize) * scale;
}
