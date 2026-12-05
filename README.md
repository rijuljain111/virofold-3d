# ViroFold 3D — Viral Strain & Protein Mutation Visualizer

A full-stack **Computational Biology & Structural Virology** dashboard built with **Next.js (App Router) + TypeScript + Tailwind CSS + 3Dmol.js**, connecting live **NCBI Protein/Virus**, **RCSB PDB**, and server-side **Google Gemini**.

## Features
- **Live NCBI Sequence Fetcher (`/api/align`):** Pulls real viral surface/spike protein FASTA sequences from **NCBI E-utilities** (no key required) or accepts custom FASTA input.
- **Global Sequence Alignment Engine (`src/server/proteinAlign.ts`):** Runs Needleman-Wunsch alignment to detect substitutions, insertions, and deletions alongside amino acid physicochemical shifts.
- **Interactive 3D Protein Viewer (`src/components/Protein3DViewer.tsx`):** Fetches real crystal structures from **RCSB PDB** (`/api/pdb/[pdbId]`) and renders an interactive 3D molecule with `3Dmol.js`, highlighting mutated residues in 3D and zooming on click.
- **Structural AI Summary:** Server-side Gemini summarizes receptor binding and immune-escape hotspots while keeping `GEMINI_API_KEY` hidden.

## Run Locally
```powershell
copy .env.example .env.local
# Add your GEMINI_API_KEY inside .env.local

npm install
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

## Deploy to Vercel
1. Push `virofold-3d` to GitHub.
2. Import into [vercel.com](https://vercel.com), add `GEMINI_API_KEY` in **Environment Variables**, and deploy.
