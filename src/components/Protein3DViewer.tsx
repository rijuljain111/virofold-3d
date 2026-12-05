"use client";

import React, { useEffect, useRef, useState } from "react";
import { Loader2, RotateCcw } from "lucide-react";

interface Protein3DViewerProps {
  pdbId: string;
  chainId: string;
  mutatedPositions: number[];
  focusedPosition: number | null;
}

interface Viewer3DMol {
  addModel: (data: string, format: string) => void;
  setStyle: (
    sel: Record<string, unknown>,
    style: Record<string, unknown>
  ) => void;
  addStyle: (
    sel: Record<string, unknown>,
    style: Record<string, unknown>
  ) => void;
  zoomTo: (sel?: Record<string, unknown>, duration?: number) => void;
  render: () => void;
  clear: () => void;
}

export default function Protein3DViewer({
  pdbId,
  chainId,
  mutatedPositions,
  focusedPosition,
}: Protein3DViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<Viewer3DMol | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [viewerError, setViewerError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load3D() {
      if (!containerRef.current) return;
      setLoading(true);
      setViewerError(null);

      try {
        const [$3Dmol, pdbRes] = await Promise.all([
          import("3dmol"),
          fetch(`/api/pdb/${encodeURIComponent(pdbId)}`),
        ]);

        if (!pdbRes.ok) {
          throw new Error(`Could not load 3D structure ${pdbId}.`);
        }
        const pdbText = await pdbRes.text();
        if (cancelled || !containerRef.current) return;

        containerRef.current.innerHTML = "";
        const viewer = $3Dmol.createViewer(containerRef.current, {
          backgroundColor: "#060914",
        }) as unknown as Viewer3DMol;

        viewer.addModel(pdbText, "pdb");

        // Base style: ACE2 / host chains in muted slate, viral chain in cyan
        viewer.setStyle(
          {},
          { cartoon: { color: "#475569", opacity: 0.75 } }
        );
        viewer.setStyle(
          { chain: chainId },
          { cartoon: { color: "#38bdf8" } }
        );

        if (mutatedPositions.length > 0) {
          viewer.addStyle(
            { chain: chainId, resi: mutatedPositions },
            {
              sphere: { color: "#f43f5e", radius: 1.45 },
              stick: { color: "#fb7185" },
            }
          );
        }

        if (focusedPosition) {
          viewer.addStyle(
            { chain: chainId, resi: [focusedPosition] },
            {
              sphere: { color: "#facc15", radius: 2.1 },
            }
          );
          viewer.zoomTo({ chain: chainId, resi: [focusedPosition] }, 450);
        } else {
          viewer.zoomTo({ chain: chainId });
        }

        viewer.render();
        viewerRef.current = viewer;
      } catch (err) {
        if (!cancelled) {
          setViewerError(
            err instanceof Error ? err.message : "3D WebGL viewer failed."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load3D();
    return () => {
      cancelled = true;
    };
  }, [pdbId, chainId, mutatedPositions, focusedPosition]);

  function handleResetZoom() {
    if (!viewerRef.current) return;
    viewerRef.current.zoomTo({ chain: chainId }, 350);
    viewerRef.current.render();
  }

  return (
    <div className="relative flex flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#060914]">
      <div className="flex items-center justify-between border-b border-slate-800/80 px-3.5 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-3 text-slate-300">
          <span>
            PDB: <strong className="text-sky-400">{pdbId}</strong> (Chain{" "}
            {chainId})
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] text-rose-300">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
            Mutated Sites
          </span>
          {focusedPosition && (
            <span className="inline-flex items-center gap-1 text-[11px] text-amber-300">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
              Selected: Pos {focusedPosition}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleResetZoom}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2 py-1 text-[11px] text-slate-300 hover:text-white"
        >
          <RotateCcw className="h-3 w-3" />
          Reset View
        </button>
      </div>

      <div className="relative h-[340px] w-full">
        <div ref={containerRef} className="h-full w-full" />
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center gap-2 bg-[#060914]/85 text-xs text-sky-300">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading 3D PDB structure ({pdbId})...
          </div>
        )}
        {viewerError && (
          <div className="absolute inset-0 flex items-center justify-center p-4 text-center text-xs text-rose-300">
            {viewerError}
          </div>
        )}
      </div>
    </div>
  );
}
