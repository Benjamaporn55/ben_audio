
import { GoogleGenAI, Modality } from '@google/genai';
import type { GroundingChunk } from '../types';

if (!process.env.API_KEY) {
  throw new Error('API_KEY environment variable is not set');
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

interface SummaryResult {
  summary: string;
  sources: GroundingChunk[];
}

export async function generateSummary(articleText: string): Promise<SummaryResult> {
  const model = 'gemini-2.5-flash';
  const prompt = `Please provide a concise, easy-to-understand summary of the following news article. Focus on the key points and main takeaways.\n\nArticle:\n${articleText}`;

  try {
    const response = await ai.models.generateContent({
      model: model,
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    const summary = response.text;
    if (!summary) {
      throw new Error('Failed to generate summary text.');
    }
    
    const groundingMetadata = response.candidates?.[0]?.groundingMetadata;
    const sources = groundingMetadata?.groundingChunks?.filter(chunk => chunk.web?.uri && chunk.web?.title) ?? [];

    return { summary, sources: sources as GroundingChunk[] };

  } catch (error) {
    console.error('Error generating summary:', error);
    throw new Error('Could not get summary from Gemini API.');
  }
}

export async function generateSpeech(text: string): Promise<string> {
    const model = 'gemini-2.5-flash-preview-tts';
    const prompt = `Say in a clear, engaging, and professional news-reader voice: ${text}`;
    
    try {
        const response = await ai.models.generateContent({
            model: model,
            contents: [{ parts: [{ text: prompt }] }],
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: {
                        prebuiltVoiceConfig: { voiceName: 'Kore' },
                    },
                },
            },
        });
        
        const audioData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

        if (!audioData) {
            throw new Error('No audio data received from API.');
        }

        return audioData;
    } catch (error) {
        console.error('Error generating speech:', error);
        throw new Error('Could not get audio from Gemini API.');
    }
}
