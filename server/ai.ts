import { GoogleGenAI, Type } from '@google/genai';
import { cleanEnv } from './env.ts';

const PRIVACY_SYSTEM_INSTRUCTION = `You are an editorial family memory assistant for "STORYNORA".
Strict privacy & safety rules:
- Never attempt to identify people, children, or faces, and never guess names, ages, genders, ethnicities, or medical details.
- Focus exclusively on warm, poetic, emotionally resonant descriptions of moments, seasons, celebrations, lighting, and keepsakes.
- Never invent factual dates, places, or names that were not provided by the user.
- Keep copy concise, warm, and natural.`;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = cleanEnv(process.env.GEMINI_API_KEY);
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function isAiStudioConfigured(): boolean {
  return Boolean(cleanEnv(process.env.GEMINI_API_KEY));
}

function parseAiJsonResponse<T>(rawText: string | undefined): T {
  const trimmed = (rawText ?? '{}').trim();
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    throw new Error('The writing assistant returned an unexpected format. Please try again.');
  }
}

export async function generateAiMemoryAssist(input: {
  task: 'caption' | 'story' | 'album_titles' | 'book_chapter' | 'smart_organize';
  notes?: string;
  title?: string;
  contextType?: string;
  imageBuffer?: Buffer;
  imageMimeType?: string;
  items?: Array<{ id: string; title: string; description: string; date: string }>;
}): Promise<{
  aiAvailable: boolean;
  suggestions: string[];
  structured?: Record<string, unknown>;
  message?: string;
}> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      aiAvailable: false,
      suggestions: [],
      message:
        'AI Memory Studio requires GEMINI_API_KEY in Settings > Secrets. You can still write and edit all captions, stories, and titles manually.',
    };
  }

  const safeNotes = (input.notes || '').slice(0, 2000).trim();
  const safeTitle = (input.title || '').slice(0, 200).trim();
  const safeContext = (input.contextType || 'family keepsake').slice(0, 80).trim();

  if (input.task === 'caption') {
    const parts: Array<Record<string, unknown>> = [];
    if (input.imageBuffer && input.imageMimeType) {
      parts.push({
        inlineData: {
          mimeType: input.imageMimeType,
          data: input.imageBuffer.toString('base64'),
        },
      });
    }
    parts.push({
      text: `Write 3 warm, short photo caption options (each under 18 words) for a ${safeContext}. Title hint: "${safeTitle}". User notes: "${safeNotes}". Describe the atmosphere and keepsake feeling without naming or identifying anyone in the photo.`,
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: { parts },
      config: {
        systemInstruction: PRIVACY_SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            captions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
        },
      },
    });
    const parsed = parseAiJsonResponse<{ captions?: string[] }>(response.text);
    return {
      aiAvailable: true,
      suggestions: Array.isArray(parsed.captions) ? parsed.captions.slice(0, 5) : [],
    };
  }

  if (input.task === 'story') {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Polish these brief user notes into 2 heartfelt, natural memory story drafts (60-110 words each) for a ${safeContext}. Title: "${safeTitle}". Notes: "${safeNotes}".`,
      config: {
        systemInstruction: PRIVACY_SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            stories: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
        },
      },
    });
    const parsed = parseAiJsonResponse<{ stories?: string[] }>(response.text);
    return {
      aiAvailable: true,
      suggestions: Array.isArray(parsed.stories) ? parsed.stories.slice(0, 3) : [],
    };
  }

  if (input.task === 'album_titles') {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Suggest 5 timeless, poetic collection titles (each 2-6 words) for a ${safeContext}. Notes/theme: "${safeTitle} ${safeNotes}".`,
      config: {
        systemInstruction: PRIVACY_SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            titles: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
        },
      },
    });
    const parsed = parseAiJsonResponse<{ titles?: string[] }>(response.text);
    return {
      aiAvailable: true,
      suggestions: Array.isArray(parsed.titles) ? parsed.titles.slice(0, 5) : [],
    };
  }

  if (input.task === 'book_chapter') {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Write a gentle 2-3 sentence Memory Book chapter introduction for "${safeTitle}" in a ${safeContext}. User notes: "${safeNotes}".`,
      config: {
        systemInstruction: PRIVACY_SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            introduction: { type: Type.STRING },
            shortCaption: { type: Type.STRING },
          },
        },
      },
    });
    const parsed = parseAiJsonResponse<{
      introduction?: string;
      shortCaption?: string;
    }>(response.text);
    return {
      aiAvailable: true,
      suggestions: [parsed.introduction || '', parsed.shortCaption || ''].filter(Boolean),
      structured: parsed,
    };
  }

  // smart_organize
  const itemSummary = (input.items || [])
    .slice(0, 30)
    .map((it) => `- [${it.id}] (${it.date}) ${it.title}: ${it.description.slice(0, 120)}`)
    .join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Suggest 2-4 clean thematic categories and chapter groupings for these family memories:\n${itemSummary || safeNotes}`,
    config: {
      systemInstruction: PRIVACY_SYSTEM_INSTRUCTION,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          suggestedCategories: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          groupingSummary: { type: Type.STRING },
        },
      },
    },
  });
  const parsed = parseAiJsonResponse<{
    suggestedCategories?: string[];
    groupingSummary?: string;
  }>(response.text);
  return {
    aiAvailable: true,
    suggestions: Array.isArray(parsed.suggestedCategories) ? parsed.suggestedCategories : [],
    structured: parsed,
  };
}
