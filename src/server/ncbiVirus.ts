import "server-only";

export interface FastaRecord {
  header: string;
  sequence: string;
  source: string;
}

export function parseFasta(rawText: string, fallbackHeader: string): FastaRecord {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let header = fallbackHeader;
  const seqLines: string[] = [];

  for (const line of lines) {
    if (line.startsWith(">")) {
      header = line.slice(1).trim();
    } else {
      seqLines.push(line.toUpperCase().replace(/[^A-Z*X-]/g, ""));
    }
  }

  const sequence = seqLines.join("").replace(/-/g, "");
  if (sequence.length < 10) {
    throw new Error(
      `Protein sequence "${header}" is too short (minimum 10 amino acids).`
    );
  }

  return { header, sequence, source: "Custom FASTA Input" };
}

/**
 * Fetches a live protein sequence in FASTA format from NCBI E-utilities (free, no key needed).
 */
export async function fetchNcbiProteinFasta(
  accession: string
): Promise<FastaRecord> {
  const cleanId = accession.trim();
  if (!/^[A-Za-z0-9._-]+$/.test(cleanId)) {
    throw new Error(`Invalid NCBI accession format: "${cleanId}"`);
  }

  const url = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=protein&id=${encodeURIComponent(
    cleanId
  )}&rettype=fasta&retmode=text`;

  const res = await fetch(url, {
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    throw new Error(
      `NCBI Virus/Protein API returned HTTP ${res.status} for "${cleanId}".`
    );
  }

  const text = await res.text();
  if (!text.includes(">")) {
    throw new Error(
      `NCBI did not return a valid FASTA record for accession "${cleanId}".`
    );
  }

  const parsed = parseFasta(text, cleanId);
  return {
    ...parsed,
    source: `NCBI Protein API (${cleanId})`,
  };
}
