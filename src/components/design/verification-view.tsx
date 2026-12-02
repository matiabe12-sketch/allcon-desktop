"use client";

import { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shell/page-header";
import { difference, type Benchmark, type BenchmarkRow } from "@/lib/design/verification/types";

type Ran = { benchmark: Benchmark; rows: BenchmarkRow[] | null; error: string | null; ms: number };

const fmt = (v: number) => {
  if (!Number.isFinite(v)) return "—";
  const a = Math.abs(v);
  if (a === 0) return "0";
  if (a >= 1000) return v.toLocaleString("en-US", { maximumFractionDigits: 0 });
  if (a >= 100) return v.toLocaleString("en-US", { maximumFractionDigits: 1 });
  if (a >= 1) return v.toLocaleString("en-US", { maximumFractionDigits: 3 });
  return v.toPrecision(3);
};

const pct = (d: number) => {
  if (!Number.isFinite(d)) return "—";
  const p = d * 100;
  if (Math.abs(p) < 0.005) return "0.00%";
  return `${p > 0 ? "+" : "−"}${Math.abs(p) < 0.1 ? Math.abs(p).toFixed(3) : Math.abs(p).toFixed(2)}%`;
};

/** Runs every benchmark here, in the browser, with the same code the design tools use. */
export function VerificationView({ version }: { version: string | null }) {
  const [ran, setRan] = useState<Ran[] | null>(null);
  const [ranAt, setRanAt] = useState<string>("");

  useEffect(() => {
    let live = true;
    (async () => {
      const [{ BENCHMARKS }, { browserLpSolver }] = await Promise.all([import("@/lib/design/verification/registry"), import("@/lib/design/stm/lp-browser")]);
      const out: Ran[] = [];
      for (const b of BENCHMARKS) {
        const t0 = performance.now();
        try {
          out.push({ benchmark: b, rows: await b.rows({ lp: browserLpSolver }), error: null, ms: performance.now() - t0 });
        } catch (e) {
          out.push({ benchmark: b, rows: null, error: e instanceof Error ? e.message : String(e), ms: performance.now() - t0 });
        }
        if (live) setRan([...out]);
      }
      if (live) setRanAt(new Date().toLocaleString());
    })();
    return () => {
      live = false;
    };
  }, []);

  const rows = (ran ?? []).flatMap((r) => r.rows ?? []);
  const groups = [...new Set((ran ?? []).map((r) => r.benchmark.group))];
  const within1 = rows.filter((r) => Math.abs(difference(r)) <= 0.01 || Math.abs(r.computed - r.published) <= 0.0005).length;
  const failed = (ran ?? []).filter((r) => r.error);

  return (
    <div id="verification-report" className="space-y-6">
      <style>{`@media print {
  body * { visibility: hidden; }
  #verification-report, #verification-report * { visibility: visible; }
  #verification-report { position: absolute; left: 0; top: 0; width: 100%; padding: 0 0.5in; }
  .vr-noprint { display: none !important; }
  .vr-card { break-inside: avoid-page; }
}`}</style>
      <PageHeader
        title="Verification"
        description="Published worked examples run through allcon's design tools, here in your browser, with each value beside the published one. Differences are stated as they are; the larger ones are explained."
        actions={
          <Button variant="outline" className="vr-noprint" onClick={() => window.print()} disabled={!ranAt}>
            <Printer /> Print report
          </Button>
        }
      />

      <div className="rounded-lg border bg-card p-4 text-sm">
        {ran === null ? (
          <p className="text-muted-foreground">Running the examples…</p>
        ) : (
          <div className="flex flex-wrap gap-x-8 gap-y-2">
            <span>
              <span className="font-medium">{ran.length}</span> examples, <span className="font-medium">{rows.length}</span> values compared
            </span>
            <span>
              <span className="font-medium">{within1}</span> within 1% of the published value
            </span>
            {failed.length > 0 && <span className="font-medium text-destructive">{failed.length} could not be run</span>}
            <span className="text-muted-foreground">
              Version {version ?? "local build"}
              {ranAt ? `, run ${ranAt}` : ", running…"}
            </span>
          </div>
        )}
        <p className="mt-3 text-muted-foreground">
          The examples follow earlier AASHTO editions; allcon follows the 10th Edition (2024). Where a provision changed, the row says so and the
          published value is shown as published. Nothing here is a pass mark: a difference is either explained or listed as untraced.
        </p>
      </div>

      {groups.map((g) => (
        <section key={g} className="space-y-4">
          <h2 className="text-lg font-semibold">{g}</h2>
          {ran!
            .filter((r) => r.benchmark.group === g)
            .map((r) => (
              <BenchmarkCard key={r.benchmark.id} ran={r} />
            ))}
        </section>
      ))}
    </div>
  );
}

function BenchmarkCard({ ran }: { ran: Ran }) {
  const b = ran.benchmark;
  return (
    <div className="vr-card rounded-lg border bg-card">
      <div className="space-y-1 border-b px-4 py-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-medium">{b.title}</h3>
          <span className="text-xs text-muted-foreground">
            {b.toolName} · {ran.ms < 1 ? "<1" : Math.round(ran.ms)} ms
          </span>
        </div>
        <p className="text-sm text-muted-foreground">{b.source}</p>
        <p className="text-sm">{b.summary}</p>
        {b.editions && b.editions.length > 0 && (
          <details className="text-sm">
            <summary className="cursor-pointer text-muted-foreground select-none">Edition differences ({b.editions.length})</summary>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-muted-foreground">
              {b.editions.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </details>
        )}
      </div>
      {ran.error ? (
        <p className="px-4 py-3 text-sm text-destructive">Could not run: {ran.error}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="px-4 py-2 font-medium">Where</th>
                <th className="px-2 py-2 font-medium">Value</th>
                <th className="px-2 py-2 text-right font-medium">Published</th>
                <th className="px-2 py-2 text-right font-medium">allcon</th>
                <th className="px-2 py-2 text-right font-medium">Difference</th>
                <th className="px-4 py-2 font-medium">Note</th>
              </tr>
            </thead>
            <tbody>
              {ran.rows!.map((r, k) => {
                const d = difference(r);
                const large = Math.abs(d) > 0.02 && Math.abs(r.computed - r.published) > 0.0005;
                return (
                  <tr key={k} className="border-b align-top last:border-0">
                    <td className="px-4 py-1.5 whitespace-nowrap text-muted-foreground">{r.ref}</td>
                    <td className="px-2 py-1.5">{r.item}</td>
                    <td className="px-2 py-1.5 text-right whitespace-nowrap tabular-nums">
                      {fmt(r.published)} <span className="text-muted-foreground">{r.unit}</span>
                    </td>
                    <td className="px-2 py-1.5 text-right whitespace-nowrap tabular-nums">
                      {fmt(r.computed)} <span className="text-muted-foreground">{r.unit}</span>
                    </td>
                    <td className={`px-2 py-1.5 text-right whitespace-nowrap tabular-nums ${large ? "font-medium" : "text-muted-foreground"}`}>{pct(d)}</td>
                    <td className="min-w-64 px-4 py-1.5 text-muted-foreground">{r.note}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
