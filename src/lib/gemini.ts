import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { getGeminiModel, requireEnv } from '@/lib/env';

let cachedAi: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({ apiKey: requireEnv('GEMINI_API_KEY') });
  }
  return cachedAi;
}

export interface GenerateStructuredOptions<T extends z.ZodTypeAny> {
  systemInstruction: string;
  prompt: string;
  schema: T;
  model?: string;
  temperature?: number;
  maxRetries?: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractJsonText(rawText: string): string {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return cleaned.slice(firstBrace, lastBrace + 1);
  }
  return cleaned;
}

export async function generateStructuredJson<T extends z.ZodTypeAny>(
  options: GenerateStructuredOptions<T>
): Promise<{ data: z.infer<T>; modelId: string }> {
  const modelId = options.model ?? getGeminiModel();
  const ai = getClient();
  const maxAttempts = (options.maxRetries ?? 2) + 1;
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: modelId,
        contents: options.prompt,
        config: {
          systemInstruction: options.systemInstruction,
          temperature: options.temperature ?? 0.3,
          responseMimeType: 'application/json',
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        throw new Error(`Gemini (${modelId}) returned an empty response.`);
      }

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(extractJsonText(rawText));
      } catch (err) {
        throw new Error(
          `Gemini (${modelId}) returned invalid JSON: ${err instanceof Error ? err.message : String(err)}`
        );
      }

      const validated = options.schema.safeParse(parsedJson);
      if (!validated.success) {
        throw new Error(
          `Gemini (${modelId}) JSON failed schema validation: ${validated.error.issues
            .map((i) => `${i.path.join('.')}: ${i.message}`)
            .join('; ')}`
        );
      }

      return { data: validated.data, modelId };
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt < maxAttempts) {
        await sleep(700 * attempt);
      }
    }
  }

  throw lastError ?? new Error(`Gemini (${modelId}) failed after ${maxAttempts} attempts.`);
}
