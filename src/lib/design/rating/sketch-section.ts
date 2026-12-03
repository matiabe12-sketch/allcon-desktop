// The typical section cut from the inspection sketch, for the calc package: the box the rater marked on
// the sketch's page, cropped and embedded as a picture (the package then shows the inspector's own
// drawing of the section rather than ALLCON's).

import { getFile } from "@/lib/storage";
import type { DtInputs } from "./double-tee";

export type SketchPicture = { href: string; width: number; height: number; name: string };

/** The cropped section as a PNG data URL, or null when the sketch has no section marked. */
export async function sketchSectionPicture(i: DtInputs, read: (key: string) => Promise<Uint8Array> = getFile): Promise<SketchPicture | null> {
  const sk = i.sketch;
  const s = sk?.section;
  const page = s && sk.pages[s.page];
  if (!sk || !s || !page) return null;
  const { createCanvas, loadImage } = await import("@napi-rs/canvas");
  const img = await loadImage(Buffer.from(await read(page.key)));
  const [x0, y0, x1, y1] = s.box;
  const sx = Math.round(x0 * img.width);
  const sy = Math.round(y0 * img.height);
  const sw = Math.max(1, Math.round((x1 - x0) * img.width));
  const sh = Math.max(1, Math.round((y1 - y0) * img.height));
  // Enough pixels to print sharp at the figure's width, no more (the package carries it).
  const scale = Math.min(1, 1600 / sw);
  const w = Math.round(sw * scale);
  const h = Math.round(sh * scale);
  const c = createCanvas(w, h);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  const png = c.toBuffer("image/png");
  return { href: `data:image/png;base64,${png.toString("base64")}`, width: w, height: h, name: sk.name };
}
