# ViroFold 3D — Viral Strain & Protein Mutation Visualizer

[![Live App](https://img.shields.io/badge/Live%20Demo-virofold--3d.vercel.app-8b5cf6?style=for-the-badge&logo=vercel&logoColor=white)](https://virofold-3d.vercel.app)

> **Live App:** [https://virofold-3d.vercel.app](https://virofold-3d.vercel.app)

**ViroFold 3D** fetches live viral protein FASTA sequences from **NCBI**, executes **Needleman-Wunsch global sequence alignment** to detect substitutions, insertions, and deletions (plus physicochemical shifts), and maps mutated residues interactively onto **real 3D RCSB PDB crystal structures** using WebGL (`3Dmol.js`). Sequence alignment and 3D structure visualization work **without any API key**.

---

## Bioinformatics Theory & Algorithms

### 1. Needleman-Wunsch Global Sequence Alignment (`src/server/proteinAlign.ts`)
Computes an optimal end-to-end alignment between a reference protein sequence $A$ (length $n$) and variant sequence $B$ (length $m$, each `10–2,500` amino acids) using a flat `Int32Array((n + 1) × (m + 1))` dynamic programming matrix ($O(n \cdot m)$ time and space):

$$F(i, j) = \max\!\begin{cases} F(i-1, j-1) + s(A_i, B_j) & \text{(diagonal match/mismatch)} \\ F(i-1, j) - 2 & \text{(deletion / gap in variant)} \\ F(i, j-1) - 2 & \text{(insertion / gap in reference)} \end{cases}$$

- **Linear Scoring Scheme:** `MATCH = +2`, `MISMATCH = -1`, `GAP = -2` (tie-break order: diagonal ≥ up ≥ left).
- **Sequence Identity %:** $\operatorname{round}\!\left(\frac{\text{matches}}{|\text{alignedRef}|} \times 1000\right) / 10$ (alignment gaps included in denominator).
- **Mutation Labeling:** tracks 1-indexed reference coordinates to emit `X<pos>Y` (substitution), `del<X><pos>` (deletion), and `ins<pos><Y>` (insertion). Flags positions `319–541` as **RBD hotspot** *(calibrated to SARS-CoV-2 Spike Receptor-Binding Domain numbering)*.
- **Output Windowing:** `WINDOW_SIZE = 60` aligned residues (keeps the opening window plus windows containing diffs, max `12` windows). The `mutations` list is capped at `120` items while `totalMutations` preserves the full count.

### 2. Physicochemical Shift Analysis (`AA_CLASS`)
Each amino acid is classified into functional side-chain groups so impactful changes (e.g., charge inversions or proline/glycine flexibility shifts) stand out:
- **Hydrophobic:** `A, V, I, L, M`
- **Aromatic / Hydrophobic:** `F, W`
- **Aromatic / Polar:** `Y`
- **Polar Uncharged:** `S, T, N, Q`
- **Basic (`+`):** `K, R, H`
- **Acidic (`−`):** `D, E`
- **Special:** `P` (Proline), `G` (Glycine), `C` (Cysteine)
- **Stop / Unknown:** `*`, `X`

### 3. Live Biological Databases & 3D WebGL Rendering
- **NCBI E-utilities (`src/server/ncbiVirus.ts`, free):** fetches live protein FASTAs from `efetch.fcgi?db=protein&rettype=fasta&retmode=text` (`10 s` timeout, accession validated by regex).
- **RCSB PDB Proxy (`GET /api/pdb/[pdbId]`):** validates 4-character PDB IDs, proxies `https://files.rcsb.org/download/<PDBID>.pdb` (`12 s` timeout) with `Cache-Control: public, max-age=86400`.
- **3Dmol.js Viewer (`Protein3DViewer.tsx`):** renders host/partner chains in slate cartoon (`#475569`, opacity `0.75`), the target viral chain in cyan cartoon (`#38bdf8`), mutated residues as rose spheres (`#f43f5e`, `r = 1.45`) + sticks, and the currently selected residue as a zoomed yellow highlight (`#facc15`, `r = 2.1`).
- **Curated Presets** (vs Wuhan reference `YP_009724390.1` on PDB `6M0J`, Chain `E`):
  - **Omicron BA.1:** `UFO69279.1`
  - **Delta:** `QWK65230.1`
  - **Alpha:** `QWE88920.1`

### 4. Optional Gemini Structural Interpretation (`src/server/gemini.ts`)
When `GEMINI_API_KEY` is present server-side (`server-only`, default `gemini-3.5-flash-lite`, `temperature: 0.25`), sends up to the first `25` mutations to produce `{ overview, bindingAndEscapeNote, structuralHotspots (3) }`. Fails gracefully with an informational note if unset.

---

## Tech Stack & API Routes

- **Framework:** Next.js `15` (App Router), React `19`, TypeScript `5.8`, Tailwind CSS, Lucide React
- **3D Engine:** `3dmol` (`^2.4.2`)
- **Rate Limit:** `25` requests / `60 s` per IP on `/api/align` (in-memory sliding window)

| Route | Purpose |
| --- | --- |
| `POST /api/align` | Fetches NCBI FASTA (or parses custom FASTA), runs Needleman-Wunsch, calls optional Gemini |
| `GET /api/pdb/[pdbId]` | Cached RCSB PDB coordinate proxy (`max-age=86400`) |

---

## Caveats

- Uses linear gap scoring (no affine gap penalties or BLOSUM62 substitution matrix).
- `inRbd` (`319–541`) assumes SARS-CoV-2 Spike numbering even when aligning unrelated viral proteins.
- Full-length Spike accessions (~1,273 aa) are mapped onto PDB `6M0J` Chain `E`, which resolves only the RBD crystal fragment—residues outside the resolved coordinates do not appear in the 3D view.
- Educational and research visualization tool only.

---

## Environment Variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | Optional | Enables plain-English structural/escape commentary (alignment + 3D work without it) |
| `GEMINI_MODEL` | Optional | Overrides default model (`gemini-3.5-flash-lite`) |

---

## Run Locally

```bash
npm install
# Optional: copy .env.example to .env.local and add GEMINI_API_KEY
npm run dev
```

Build & lint: `npm run build && npm run start && npm run lint`.

---

## Author

Built by **Rijul Jain** · Computer Science & Bioscience, Uka Tarsadia University, Bardoli  
Portfolio: [https://rijul-jain.vercel.app](https://rijul-jain.vercel.app)
