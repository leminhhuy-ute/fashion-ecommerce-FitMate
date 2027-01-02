// One way to ask Gemini for text. Every caller has its own answer for null: no key, no quota, or a slow network.
import { getActiveGeminiConfig } from './geminiTryOn.mjs';

// The second model answers when Google has withdrawn the first one for this key
const MODELS = ['gemini-2.5-flash', 'gemini-3.6-flash'];

const apiKey = () => getActiveGeminiConfig()?.apiKey || process.env.GEMINI_API_KEY || '';
export const hasGemini = () => process.env.NODE_ENV !== 'test' && Boolean(apiKey());

/** Phone numbers and emails stay in the shop. */
export const hideContacts = (text) => String(text ?? '')
  .replace(/[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+/g, '[email]')
  .replace(/(?<!\d)(?:\+?84|0)(?:[\s.-]?\d){9}(?!\d)/g, '[số điện thoại]');

/** images are inlineData parts sent before the prompt. Returns the text, or the parsed object when json is set, or null. */
export async function askGemini({ system, prompt, images = [], history = [], json = false, timeoutMs = 15000, maxTokens = 700, fetchImpl = fetch, key = hasGemini() ? apiKey() : '' }) {
  if (!key) return null;
  const contents = [
    ...history.map((turn) => ({ role: turn.role === 'assistant' ? 'model' : 'user', parts: [{ text: hideContacts(turn.text) }] })),
    { role: 'user', parts: [...images, { text: hideContacts(prompt) }] },
  ];
  for (const model of MODELS) {
    const isFirst = model === MODELS[0];
    try {
      const res = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        signal: AbortSignal.timeout(timeoutMs),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents,
          generationConfig: {
            temperature: 0.4,
            // The newer model also counts its thinking here
            maxOutputTokens: isFirst ? maxTokens : maxTokens + 2000,
            ...(json ? { responseMimeType: 'application/json' } : {}),
            ...(isFirst ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
          },
        }),
      });
      if (res.status === 404) continue;
      if (!res.ok) return null;
      const candidate = (await res.json())?.candidates?.[0];
      // A cut answer is worse than none
      if (candidate?.finishReason && candidate.finishReason !== 'STOP') return null;
      const text = (candidate?.content?.parts || []).filter((part) => !part.thought).map((part) => part.text || '').join('').trim();
      if (!text) return null;
      return json ? JSON.parse(text) : text;
    } catch {
      return null;
    }
  }
  return null;
}
