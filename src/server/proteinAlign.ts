import "server-only";
import type { AlignmentWindow, ProteinMutation } from "@/types/viro";

const AA_CLASS: Record<string, string> = {
  A: "Hydrophobic", V: "Hydrophobic", I: "Hydrophobic", L: "Hydrophobic",
  M: "Hydrophobic", F: "Aromatic/Hydrophobic", W: "Aromatic/Hydrophobic",
  Y: "Aromatic/Polar", P: "Special (Proline)", G: "Special (Glycine)",
  C: "Special (Cysteine)", S: "Polar Uncharged", T: "Polar Uncharged",
  N: "Polar Uncharged", Q: "Polar Uncharged",
  K: "Basic (+)", R: "Basic (+)", H: "Basic (+)",
  D: "Acidic (-)", E: "Acidic (-)",
  "*": "Stop", X: "Unknown",
};

/**
 * Global Needleman-Wunsch sequence aligner for viral surface/spike proteins.
 * Uses flat Int32Arrays so aligning ~1,300 aa Spike proteins completes in milliseconds.
 */
export function alignProteinSequences(
  refSeq: string,
  varSeq: string
): {
  alignedRef: string;
  alignedVar: string;
  identityPercent: number;
  mutations: ProteinMutation[];
  windows: AlignmentWindow[];
} {
  const n = refSeq.length;
  const m = varSeq.length;

  if (n > 2500 || m > 2500) {
    throw new Error(
      "Sequence length exceeds 2,500 amino acids for interactive alignment."
    );
  }

  const MATCH = 2;
  const MISMATCH = -1;
  const GAP = -2;

  const cols = m + 1;
  const dp = new Int32Array((n + 1) * cols);

  for (let i = 0; i <= n; i++) dp[i * cols] = i * GAP;
  for (let j = 0; j <= m; j++) dp[j] = j * GAP;

  for (let i = 1; i <= n; i++) {
    const rChar = refSeq[i - 1];
    const rowOffset = i * cols;
    const prevRowOffset = (i - 1) * cols;

    for (let j = 1; j <= m; j++) {
      const score = rChar === varSeq[j - 1] ? MATCH : MISMATCH;
      const diag = dp[prevRowOffset + j - 1] + score;
      const up = dp[prevRowOffset + j] + GAP;
      const left = dp[rowOffset + j - 1] + GAP;

      dp[rowOffset + j] = diag >= up ? (diag >= left ? diag : left) : up >= left ? up : left;
    }
  }

  // Traceback
  const revRef: string[] = [];
  const revVar: string[] = [];
  let i = n;
  let j = m;

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0) {
      const score = refSeq[i - 1] === varSeq[j - 1] ? MATCH : MISMATCH;
      if (dp[i * cols + j] === dp[(i - 1) * cols + (j - 1)] + score) {
        revRef.push(refSeq[i - 1]);
        revVar.push(varSeq[j - 1]);
        i--;
        j--;
        continue;
      }
    }
    if (i > 0 && dp[i * cols + j] === dp[(i - 1) * cols + j] + GAP) {
      revRef.push(refSeq[i - 1]);
      revVar.push("-");
      i--;
    } else {
      revRef.push("-");
      revVar.push(varSeq[j - 1]);
      j--;
    }
  }

  const alignedRef = revRef.reverse().join("");
  const alignedVar = revVar.reverse().join("");

  let refPos = 0;
  let matches = 0;
  const mutations: ProteinMutation[] = [];

  for (let k = 0; k < alignedRef.length; k++) {
    const r = alignedRef[k];
    const v = alignedVar[k];
    if (r !== "-") refPos++;

    if (r === v) {
      matches++;
      continue;
    }

    const pos = Math.max(1, refPos);
    const inRbd = pos >= 319 && pos <= 541; // SARS-CoV-2 Spike RBD coordinates

    if (v === "-") {
      mutations.push({
        position: pos,
        label: `del${r}${pos}`,
        refAa: r,
        varAa: "-",
        kind: "Deletion",
        propertyShift: `${AA_CLASS[r] ?? "Residue"} deleted`,
        inRbd,
      });
    } else if (r === "-") {
      mutations.push({
        position: pos,
        label: `ins${pos}${v}`,
        refAa: "-",
        varAa: v,
        kind: "Insertion",
        propertyShift: `Inserted ${AA_CLASS[v] ?? "Residue"}`,
        inRbd,
      });
    } else {
      const refProp = AA_CLASS[r] ?? "Unknown";
      const varProp = AA_CLASS[v] ?? "Unknown";
      mutations.push({
        position: pos,
        label: `${r}${pos}${v}`,
        refAa: r,
        varAa: v,
        kind: "Substitution",
        propertyShift:
          refProp === varProp ? `Conserved (${refProp})` : `${refProp} → ${varProp}`,
        inRbd,
      });
    }
  }

  const identityPercent =
    alignedRef.length > 0
      ? Math.round((matches / alignedRef.length) * 1000) / 10
      : 0;

  // Build 60-residue visual alignment windows around regions with mutations (or first 3 windows)
  const windows: AlignmentWindow[] = [];
  const WINDOW_SIZE = 60;
  for (let start = 0; start < alignedRef.length; start += WINDOW_SIZE) {
    const refSlice = alignedRef.slice(start, start + WINDOW_SIZE);
    const varSlice = alignedVar.slice(start, start + WINDOW_SIZE);
    let matchLine = "";
    let hasDiff = false;
    for (let idx = 0; idx < refSlice.length; idx++) {
      if (refSlice[idx] === varSlice[idx]) {
        matchLine += "|";
      } else {
        matchLine += "*";
        hasDiff = true;
      }
    }
    if (hasDiff || start === 0) {
      windows.push({
        startPos: start + 1,
        refSlice,
        varSlice,
        matchLine,
      });
    }
    if (windows.length >= 12) break;
  }

  return {
    alignedRef,
    alignedVar,
    identityPercent,
    mutations,
    windows,
  };
}
