import { NextRequest, NextResponse } from "next/server";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ pdbId: string }> }
) {
  const { pdbId } = await context.params;
  const cleanId = (pdbId || "").trim().toUpperCase();

  if (!/^[A-Z0-9]{4}$/.test(cleanId)) {
    return NextResponse.json({ error: "Invalid PDB ID." }, { status: 400 });
  }

  try {
    const res = await fetch(`https://files.rcsb.org/download/${cleanId}.pdb`, {
      signal: AbortSignal.timeout(12_000),
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `RCSB PDB returned ${res.status} for ${cleanId}.` },
        { status: 404 }
      );
    }

    const pdbText = await res.text();
    return new NextResponse(pdbText, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch 3D structure from RCSB PDB." },
      { status: 502 }
    );
  }
}
