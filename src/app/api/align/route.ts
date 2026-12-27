import { NextRequest, NextResponse } from "next/server";
import { callGeminiJson } from "@/server/gemini";
import { fetchNcbiProteinFasta, parseFasta } from "@/server/ncbiVirus";
import { alignProteinSequences } from "@/server/proteinAlign";
import { checkRateLimit } from "@/server/rateLimit";
import type { StrainAnalysisResult } from "@/types/viro";

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return req.headers.get("x-real-ip") || "unknown";
}

export async function POST(req: NextRequest) {
  const limit = checkRateLimit(getClientIp(req));
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Rate limit reached. Wait ${limit.retryAfterSeconds}s before running another alignment.`,
      },
      { status: 429 }
    );
  }

  let body: {
    mode?: "ncbi" | "fasta";
    refAccession?: string;
    varAccession?: string;
    refFasta?: string;
    varFasta?: string;
    pdbId?: string;
    chainId?: string;
  };

  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const pdbId = (body.pdbId || "6M0J").trim().toUpperCase();
  const chainId = (body.chainId || "E").trim().toUpperCase();

  try {
    let refRecord;
    let varRecord;

    if (body.mode === "fasta") {
      if (!body.refFasta?.trim() || !body.varFasta?.trim()) {
        return NextResponse.json(
          { error: "Provide both Reference and Variant FASTA protein sequences." },
          { status: 400 }
        );
      }
      refRecord = parseFasta(body.refFasta, "Reference Protein");
      varRecord = parseFasta(body.varFasta, "Variant Protein");
    } else {
      const refAcc = (body.refAccession || "").trim();
      const varAcc = (body.varAccession || "").trim();
      if (!refAcc || !varAcc) {
        return NextResponse.json(
          { error: "Provide both Reference and Variant NCBI protein accession IDs." },
          { status: 400 }
        );
      }
      [refRecord, varRecord] = await Promise.all([
        fetchNcbiProteinFasta(refAcc),
        fetchNcbiProteinFasta(varAcc),
      ]);
    }

    const aligned = alignProteinSequences(refRecord.sequence, varRecord.sequence);

    let aiImpact: StrainAnalysisResult["aiImpact"] = null;
    let aiNote: string | undefined;

    const userApiKey = (req.headers.get("x-gemini-api-key") || "").trim();
    const userModel = req.headers.get("x-gemini-model") || undefined;

    if (userApiKey) {
      try {
        const keyMutations = aligned.mutations.slice(0, 25).map((m) => ({
          mutation: m.label,
          kind: m.kind,
          shift: m.propertyShift,
          inRbd: m.inRbd,
        }));

        aiImpact = await callGeminiJson<NonNullable<StrainAnalysisResult["aiImpact"]>>({
          apiKey: userApiKey,
          model: userModel,
          systemInstruction: `You are a structural virologist analyzing viral surface/spike protein mutations.
Return ONLY valid JSON with exact keys:
- "overview": 2-sentence summary of overall sequence divergence and key mutation clusters.
- "bindingAndEscapeNote": 2 sentences explaining how these amino acid shifts (especially in RBD/surface regions) could influence receptor binding, folding stability, or antibody recognition.
- "structuralHotspots": array of 3 concise bullet strings highlighting the most notable mutations detected.`,
          prompt: `Reference: ${refRecord.header}
Variant: ${varRecord.header}
Sequence Identity: ${aligned.identityPercent}%
Total Mutations: ${aligned.mutations.length}
Sample Mutations: ${JSON.stringify(keyMutations)}`,
          temperature: 0.25,
        });
      } catch (err) {
        aiNote =
          err instanceof Error
            ? `NCBI alignment succeeded, but AI summary failed: ${err.message}`
            : "NCBI alignment succeeded; AI summary unavailable.";
      }
    } else {
      aiNote =
        "Live NCBI alignment & 3D highlighting ready! Click 'Add Gemini Key' (bottom-right) to add your own free key for structural impact summaries.";
    }

    const result: StrainAnalysisResult = {
      refHeader: refRecord.header,
      varHeader: varRecord.header,
      refLength: refRecord.sequence.length,
      varLength: varRecord.sequence.length,
      identityPercent: aligned.identityPercent,
      totalMutations: aligned.mutations.length,
      mutations: aligned.mutations.slice(0, 120),
      windows: aligned.windows,
      pdbId,
      chainId,
      sourcesUsed: Array.from(
        new Set([refRecord.source, varRecord.source, `RCSB PDB (${pdbId})`])
      ),
      aiImpact,
      aiNote,
    };

    return NextResponse.json({ result });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to align viral sequences.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
