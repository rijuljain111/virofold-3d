import "server-only";

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  error?: {
    message?: string;
  };
}

/**
 * BYOK server helper: only uses the visitor's own x-gemini-api-key header.
 * Never reads or falls back to process.env.GEMINI_API_KEY.
 */
export async function callGeminiJson<T>({
  apiKey,
  model,
  systemInstruction,
  prompt,
  temperature = 0.25,
}: {
  apiKey: string;
  model?: string;
  systemInstruction: string;
  prompt: string;
  temperature?: number;
}): Promise<T> {
  const key = apiKey.trim();
  if (!key) throw new Error("No visitor Gemini API key provided.");

  const normalized = (model || "gemini-3.5-flash").trim().replace(/^models\//, "");
  const candidates =
    normalized === "gemini-3.5-flash"
      ? ["gemini-3.5-flash", "3.5-flash"]
      : normalized === "3.5-flash"
        ? ["3.5-flash", "gemini-3.5-flash"]
        : [normalized];

  let lastErr: Error = new Error("Gemini request failed.");
  for (const cand of candidates) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      cand
    )}:generateContent?key=${encodeURIComponent(key)}`;

    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature,
          maxOutputTokens: 1500,
          responseMimeType: "application/json",
        },
      }),
    });

    const data = (await response.json()) as GeminiResponse;
    if (response.ok) {
      const rawText = data.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? "")
        .join("")
        .trim();
      if (!rawText) throw new Error("Gemini returned an empty response.");
      const cleaned = rawText
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();
      return JSON.parse(cleaned) as T;
    }

    lastErr = new Error(
      data?.error?.message || `Gemini API error (${response.status})`
    );
    if (response.status !== 404) throw lastErr;
  }

  throw lastErr;
}
