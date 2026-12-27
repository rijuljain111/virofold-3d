import type { Metadata } from "next";
import "./globals.css";
import { ByokKeyBar } from "@/components/ByokKeyBar";

export const metadata: Metadata = {
  title: "ViroFold 3D | Viral Strain & Protein Mutation Visualizer",
  description:
    "Pull live viral surface protein sequences from NCBI, align mutations residue-by-residue, and inspect mutated sites on an interactive 3D protein structure.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased selection:bg-indigo-500/30 selection:text-indigo-200">
        {children}
        <ByokKeyBar />
      </body>
    </html>
  );
}
