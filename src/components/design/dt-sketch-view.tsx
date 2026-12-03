"use client";

import { useRef, useState, type PointerEvent } from "react";
import { Crop, ExternalLink, Maximize2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { DtSketch } from "@/lib/design/rating/double-tee";
import { cn } from "@/lib/utils";
import { sketchUrl } from "./dt-files";

// The inspection sketch attached to a rating, beside ALLCON's drawing of the section: its pages, and
// a full-size view to read the dimensions (fit the window, or actual size and scroll). In the full-size
// view the rater can mark the typical section by dragging a box: the calc package then shows that part
// of the sketch in place of ALLCON's drawing.

type Section = NonNullable<DtSketch["section"]>;
type Box = Section["box"];

export function SketchView({
  designId,
  sketch,
  onRemove,
  onReadCallouts,
  onSection,
}: {
  designId: string;
  sketch: DtSketch;
  onRemove: () => void;
  onReadCallouts?: () => void;
  onSection?: (section: Section | undefined) => void;
}) {
  const [page, setPage] = useState(0);
  const [big, setBig] = useState(false);
  const [actual, setActual] = useState(false);
  const [marking, setMarking] = useState(false);
  const [drag, setDrag] = useState<Box | null>(null);
  const start = useRef<[number, number] | null>(null);
  const k = Math.min(page, sketch.pages.length - 1);
  const p = sketch.pages[k];
  if (!p) return null;
  const url = sketchUrl(designId, p.key);
  const sec = sketch.section;
  const shown: Box | null = drag ?? (sec && sec.page === k ? sec.box : null);

  // Pointer position as fractions of the picture.
  const at = (e: PointerEvent<HTMLDivElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))];
  };
  const boxOf = (a: [number, number], b: [number, number]): Box => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];
  const overlay = (b: Box) => (
    <div
      className="pointer-events-none absolute border-2 border-sky-500 bg-sky-400/10"
      style={{ left: `${b[0] * 100}%`, top: `${b[1] * 100}%`, width: `${(b[2] - b[0]) * 100}%`, height: `${(b[3] - b[1]) * 100}%` }}
    />
  );

  return (
    <Card>
      <CardContent className="space-y-2 py-3">
        <div className="flex flex-wrap items-center gap-1 text-xs">
          <span className="truncate font-semibold" title={sketch.name}>
            Inspection sketch: {sketch.name}
          </span>
          {sketch.pages.length > 1 &&
            sketch.pages.map((_, n) => (
              <Button key={n} size="xs" variant={n === page ? "secondary" : "ghost"} onClick={() => setPage(n)}>
                Page {n + 1}
              </Button>
            ))}
          <span className="ml-auto flex items-center gap-0.5">
            {onReadCallouts && (
              <Button size="xs" variant="ghost" onClick={onReadCallouts} title="Read the sketch's labeled callouts (units, deck, flange, asphalt, span, widths)">
                Read callouts
              </Button>
            )}
            {onSection && (
              <Button
                size="xs"
                variant="ghost"
                onClick={() => (setMarking(true), setActual(false), setBig(true))}
                title="Drag a box around the typical section: the calc package shows it in place of ALLCON's drawing"
              >
                <Crop className="size-3" /> {sec ? "Typical section marked" : "Mark typical section"}
              </Button>
            )}
            <Button size="icon-xs" variant="ghost" aria-label="Full size" title="Full size" onClick={() => setBig(true)}>
              <Maximize2 />
            </Button>
            <a href={url} target="_blank" rel="noreferrer" aria-label="Open in a new tab" title="Open in a new tab" className="inline-flex size-6 items-center justify-center rounded-md hover:bg-muted">
              <ExternalLink className="size-3" />
            </a>
            <Button size="icon-xs" variant="ghost" aria-label="Remove the sketch" title="Remove the sketch" onClick={onRemove}>
              <Trash2 />
            </Button>
          </span>
        </div>
        <button type="button" className="block w-full cursor-zoom-in" onClick={() => setBig(true)}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a stored picture behind a signed redirect */}
          <img src={url} alt={`${sketch.name}, page ${page + 1}`} className="max-h-[520px] w-full rounded border object-contain" />
        </button>
      </CardContent>
      {big && (
        <Dialog open onOpenChange={(o) => !o && (setBig(false), setMarking(false), setDrag(null))}>
          <DialogContent className="flex h-[92vh] max-w-[96vw] flex-col gap-2 sm:max-w-[96vw]">
            <div className="flex flex-wrap items-center gap-2 pr-8 text-xs">
              <DialogTitle className="text-sm">{sketch.name}</DialogTitle>
              {!marking && (
                <Button size="xs" variant="outline" onClick={() => setActual((a) => !a)}>
                  {actual ? "Fit to window" : "Actual size"}
                </Button>
              )}
              {onSection && (
                <Button size="xs" variant={marking ? "secondary" : "outline"} onClick={() => (setMarking((m) => !m), setDrag(null))}>
                  <Crop className="size-3" /> {marking ? "Done" : "Mark typical section"}
                </Button>
              )}
              {marking && <span className="text-muted-foreground">Drag a box around the typical section, without its title. The calc package shows this part of the sketch.</span>}
              {onSection && sec && (
                <Button size="xs" variant="ghost" onClick={() => onSection(undefined)}>
                  Clear the box (use ALLCON&apos;s drawing)
                </Button>
              )}
            </div>
            <div className="min-h-0 flex-1 overflow-auto rounded border bg-white">
              {marking ? (
                <div
                  className="relative w-full cursor-crosshair touch-none select-none"
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    start.current = at(e);
                    setDrag(boxOf(start.current, start.current));
                  }}
                  onPointerMove={(e) => start.current && setDrag(boxOf(start.current, at(e)))}
                  onPointerUp={(e) => {
                    const a = start.current;
                    start.current = null;
                    if (!a) return;
                    const b = boxOf(a, at(e));
                    setDrag(null);
                    if (b[2] - b[0] >= 0.02 && b[3] - b[1] >= 0.02) onSection?.({ page: k, box: b.map((v) => +v.toFixed(4)) as Box });
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- a stored picture behind a signed redirect */}
                  <img src={url} alt={`${sketch.name}, page ${page + 1}`} className="block h-auto w-full" draggable={false} />
                  {shown && overlay(shown)}
                </div>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element -- a stored picture behind a signed redirect
                <img src={url} alt={`${sketch.name}, page ${page + 1}`} className={cn(actual ? "max-w-none" : "h-full w-full object-contain")} style={actual ? { width: p.width, height: p.height } : undefined} />
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </Card>
  );
}
