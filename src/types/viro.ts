export interface ProteinMutation {
  position: number;
  label: string;
  refAa: string;
  varAa: string;
  kind: "Substitution" | "Deletion" | "Insertion";
  propertyShift: string;
  inRbd: boolean;
}

export interface AlignmentWindow {
  startPos: number;
  refSlice: string;
  varSlice: string;
  matchLine: string;
}

export interface StrainAnalysisResult {
  refHeader: string;
  varHeader: string;
  refLength: number;
  varLength: number;
  identityPercent: number;
  totalMutations: number;
  mutations: ProteinMutation[];
  windows: AlignmentWindow[];
  pdbId: string;
  chainId: string;
  sourcesUsed: string[];
  aiImpact: {
    overview: string;
    bindingAndEscapeNote: string;
    structuralHotspots: string[];
  } | null;
  aiNote?: string;
}
