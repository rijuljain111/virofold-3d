"use client";

import React, { useMemo, useState } from "react";
import {
  Activity,
  Atom,
  Dna,
  GitCompare,
  Loader2,
  Microscope,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Protein3DViewer from "@/components/Protein3DViewer";
import type { StrainAnalysisResult } from "@/types/viro";

const VIRAL_PRESETS = [
  {
    label: "Wuhan vs. Omicron BA.1 Spike",
    refAccession: "YP_009724390.1",
    varAccession: "UFO69279.1",
    pdbId: "6M0J",
    chainId: "E",
  },
  {
    label: "Wuhan vs. Delta Spike",
    refAccession: "YP_009724390.1",
    varAccession: "QWK65230.1",
    pdbId: "6M0J",
    chainId: "E",
  },
  {
    label: "Wuhan vs. Alpha Spike",
    refAccession: "YP_009724390.1",
    varAccession: "QWE88920.1",
    pdbId: "6M0J",
    chainId: "E",
  },
];

export default function ViroFoldApp() {
  const [mode, setMode] = useState<"ncbi" | "fasta">("ncbi");
  const [refAccession, setRefAccession] = useState<string>(
    VIRAL_PRESETS[0].refAccession
  );
  const [varAccession, setVarAccession] = useState<string>(
    VIRAL_PRESETS[0].varAccession
  );
  const [pdbId, setPdbId] = useState<string>(VIRAL_PRESETS[0].pdbId);
  const [chainId, setChainId] = useState<string>(VIRAL_PRESETS[0].chainId);

  const [refFasta, setRefFasta] = useState<string>("");
  const [varFasta, setVarFasta] = useState<string>("");

  const [analysis, setAnalysis] = useState<StrainAnalysisResult | null>(null);
  const [focusedPos, setFocusedPos] = useState<number | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  async function runAlignment(overrides?: {
    refAcc: string;
    varAcc: string;
    pdb: string;
    chain: string;
  }) {
    if (loading) return;
    setError(null);
    setLoading(true);
    setFocusedPos(null);

    try {
      const res = await fetch("/api/align", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "fasta" && !overrides
            ? { mode: "fasta", refFasta, varFasta, pdbId, chainId }
            : {
                mode: "ncbi",
                refAccession: overrides?.refAcc ?? refAccession,
                varAccession: overrides?.varAcc ?? varAccession,
                pdbId: overrides?.pdb ?? pdbId,
                chainId: overrides?.chain ?? chainId,
              }
        ),
      });

      const data = (await res.json()) as {
        result?: StrainAnalysisResult;
        error?: string;
      };
      if (!res.ok || !data.result) {
        throw new Error(data.error || "Alignment failed.");
      }
      setAnalysis(data.result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  const mutatedPositions = useMemo(
    () => (analysis ? analysis.mutations.map((m) => m.position) : []),
    [analysis]
  );

  return (
    <div className="mx-auto flex min-h-screen max-w-7xl flex-col px-4 py-6 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="mb-6 flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-5 backdrop-blur sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400 ring-1 ring-sky-500/40">
            <Atom className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
              ViroFold 3D
            </h1>
            <p className="flex items-center gap-1.5 text-xs text-slate-400 sm:text-sm">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Live NCBI Viral Sequence Alignment &amp; 3D Structure Visualizer
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950 p-1">
          <button
            type="button"
            onClick={() => setMode("ncbi")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
              mode === "ncbi"
                ? "bg-sky-500 text-slate-950"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Live NCBI Virus IDs
          </button>
          <button
            type="button"
            onClick={() => setMode("fasta")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
              mode === "fasta"
                ? "bg-sky-500 text-slate-950"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Custom FASTA
          </button>
        </div>
      </header>

      {/* Controls Card */}
      <section className="mb-6 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Curated Viral Strains:
          </span>
          {VIRAL_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setMode("ncbi");
                setRefAccession(p.refAccession);
                setVarAccession(p.varAccession);
                setPdbId(p.pdbId);
                setChainId(p.chainId);
                void runAlignment({
                  refAcc: p.refAccession,
                  varAcc: p.varAccession,
                  pdb: p.pdbId,
                  chain: p.chainId,
                });
              }}
              className="rounded-full border border-slate-700 bg-slate-800 px-3 py-1 text-xs text-slate-200 transition hover:border-sky-500/60 hover:text-white"
            >
              {p.label}
            </button>
          ))}
        </div>

        {mode === "ncbi" ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-400">
                Reference Accession
              </label>
              <input
                type="text"
                value={refAccession}
                onChange={(e) => setRefAccession(e.target.value)}
                className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-400">
                Variant Accession
              </label>
              <input
                type="text"
                value={varAccession}
                onChange={(e) => setVarAccession(e.target.value)}
                className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-400">
                RCSB PDB ID
              </label>
              <input
                type="text"
                value={pdbId}
                onChange={(e) => setPdbId(e.target.value)}
                className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-400">
                Target Chain
              </label>
              <input
                type="text"
                value={chainId}
                onChange={(e) => setChainId(e.target.value)}
                className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div className="flex items-end">
              <button
                type="button"
                disabled={loading}
                onClick={() => void runAlignment()}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 py-2 text-sm font-bold text-slate-950 transition hover:bg-sky-400 disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <GitCompare className="h-4 w-4" />
                )}
                {loading ? "Aligning..." : "Pull & Align"}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <textarea
                value={refFasta}
                onChange={(e) => setRefFasta(e.target.value)}
                rows={4}
                placeholder=">Reference_Protein&#10;MFVFLVLLPLVSSQCVNLTTRTQLPPAYTNSFTRGVYYPDKVFRSSVL..."
                className="w-full resize-none rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-sky-300 focus:border-sky-500 focus:outline-none"
              />
              <textarea
                value={varFasta}
                onChange={(e) => setVarFasta(e.target.value)}
                rows={4}
                placeholder=">Variant_Protein&#10;MFVFLVLLPLVSSQCVNLTTRTQLPPAYTNSFTRGVYYPDKVFRSSVL..."
                className="w-full resize-none rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-rose-300 focus:border-sky-500 focus:outline-none"
              />
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={() => void runAlignment()}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2 text-sm font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <GitCompare className="h-4 w-4" />
              )}
              Align FASTA Sequences
            </button>
          </div>
        )}
      </section>

      {error && (
        <div className="mb-5 flex items-center justify-between rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-xs font-semibold hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {!analysis ? (
        <div className="flex min-h-[340px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center text-sm text-slate-500">
          <Microscope className="mb-3 h-10 w-10 text-slate-600" />
          <p className="font-medium text-slate-300">
            Click a viral preset above or click &ldquo;Pull &amp; Align&rdquo;
          </p>
          <p className="mt-1 max-w-lg text-xs text-slate-500">
            Fetches live viral surface proteins from NCBI, highlights every
            amino acid mutation, and maps them directly onto the 3D crystal
            structure.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: 3D Structure + AI Structural Impact */}
          <div className="space-y-5 lg:col-span-7">
            <Protein3DViewer
              pdbId={analysis.pdbId}
              chainId={analysis.chainId}
              mutatedPositions={mutatedPositions}
              focusedPosition={focusedPos}
            />

            {analysis.aiNote && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                {analysis.aiNote}
              </div>
            )}

            {analysis.aiImpact && (
              <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
                <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-400">
                  <Sparkles className="h-4 w-4" />
                  Structural Impact Analysis
                </h2>
                <p className="text-sm leading-relaxed text-slate-200">
                  {analysis.aiImpact.overview}
                </p>
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs leading-relaxed text-slate-300">
                  <strong className="mb-1 block text-sky-300">
                    Receptor Binding &amp; Immune Escape
                  </strong>
                  {analysis.aiImpact.bindingAndEscapeNote}
                </div>
                {analysis.aiImpact.structuralHotspots.length > 0 && (
                  <ul className="list-disc space-y-1 pl-5 text-xs text-slate-300">
                    {analysis.aiImpact.structuralHotspots.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* Alignment Windows */}
            {analysis.windows.length > 0 && (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
                <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
                  <Dna className="h-4 w-4 text-sky-400" />
                  Sequence Alignment Regions with Mutations
                </h3>
                <div className="max-h-[240px] space-y-3 overflow-y-auto font-mono text-[11px]">
                  {analysis.windows.map((w) => (
                    <div
                      key={w.startPos}
                      className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-950 p-2.5"
                    >
                      <div className="mb-1 text-[10px] text-slate-500">
                        Aligned Pos {w.startPos}–{w.startPos + w.refSlice.length - 1}
                      </div>
                      <div className="whitespace-pre text-sky-300">
                        Ref: {w.refSlice}
                      </div>
                      <div className="whitespace-pre text-amber-400">
                        Map: {w.matchLine}
                      </div>
                      <div className="whitespace-pre text-rose-300">
                        Var: {w.varSlice}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: Metrics + Interactive Mutation List */}
          <div className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 lg:col-span-5">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                <span className="text-[11px] text-slate-500">Identity</span>
                <strong className="mt-0.5 block text-lg text-emerald-400">
                  {analysis.identityPercent}%
                </strong>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                <span className="text-[11px] text-slate-500">Mutations</span>
                <strong className="mt-0.5 block text-lg text-rose-400">
                  {analysis.totalMutations}
                </strong>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                <span className="text-[11px] text-slate-500">Length (aa)</span>
                <strong className="mt-0.5 block text-lg text-sky-300">
                  {analysis.varLength}
                </strong>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-[11px] text-slate-400">
              <div className="truncate">
                <strong className="text-sky-300">Ref:</strong>{" "}
                {analysis.refHeader}
              </div>
              <div className="mt-0.5 truncate">
                <strong className="text-rose-300">Var:</strong>{" "}
                {analysis.varHeader}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
                <Activity className="h-4 w-4 text-rose-400" />
                Detected Mutations (Click to Zoom 3D)
              </h3>
            </div>

            <div className="max-h-[520px] flex-1 space-y-2 overflow-y-auto pr-1">
              {analysis.mutations.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No amino acid differences detected between these sequences.
                </p>
              ) : (
                analysis.mutations.map((m, idx) => {
                  const isFocused = focusedPos === m.position;
                  return (
                    <button
                      key={`${m.label}-${idx}`}
                      type="button"
                      onClick={() => setFocusedPos(m.position)}
                      className={`flex w-full items-center justify-between rounded-xl border p-2.5 text-left text-xs transition ${
                        isFocused
                          ? "border-amber-400 bg-amber-500/15"
                          : "border-slate-800 bg-slate-950/70 hover:border-sky-500/50"
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-white">
                            {m.label}
                          </span>
                          {m.inRbd && (
                            <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300">
                              RBD Hotspot
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {m.propertyShift}
                        </span>
                      </div>
                      <span className="rounded-lg border border-slate-700 px-2 py-0.5 text-[10px] text-slate-300">
                        {m.kind}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
