// AI copywriting for the admin: product description + SEO title/description.
// Uses Gemini when an API key is configured, otherwise builds a clean template from the product's own data,
// so the button always works (also offline and in tests).
import { getActiveGeminiConfig } from './geminiTryOn.mjs';

const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

function money(v) {
  return `${Math.round(Number(v) || 0).toLocaleString('vi-VN')}đ`;
}

export function templateProductCopy(product, reviewSummary) {
  const highlights = Array.isArray(product.highlights) ? product.highlights.slice(0, 3) : [];
  const occasionText = Array.isArray(product.occasions) && product.occasions.length
    ? ` Phù hợp ${product.occasions.slice(0, 3).join(', ')}.`
    : '';
  const sentences = [
    `${product.name}${product.material ? ` làm từ ${product.material}` : ''}${product.fitLabel ? `, phom ${product.fitLabel}` : ''}.`,
    highlights.length ? `Điểm nổi bật: ${highlights.join('; ')}.` : '',
    occasionText.trim(),
    reviewSummary ? `Khách hàng nói: ${reviewSummary}` : '',
  ].filter(Boolean);
  return {
    description: sentences.join(' '),
    seoTitle: `${product.name} | FitMate`.slice(0, 70),
    seoDescription: `${product.name} giá ${money(product.price)}. ${product.fitLabel || ''} ${product.material || ''}. Đổi size 15 ngày, giao toàn quốc.`
      .replace(/\s+/g, ' ').trim().slice(0, 160),
    source: 'template',
  };
}

export async function generateProductCopy(product, { reviewSummary = null, fetchImpl = fetch } = {}) {
  const fallback = templateProductCopy(product, reviewSummary);
  const apiKey = getActiveGeminiConfig()?.apiKey || process.env.GEMINI_API_KEY;
  if (!apiKey || process.env.NODE_ENV === 'test') return fallback;

  const facts = {
    name: product.name, category: product.category, material: product.material, fit: product.fitLabel,
    color: product.colorLabel, price: product.price, highlights: product.highlights, occasions: product.occasions,
    styles: product.styles, reviewSummary,
  };
  const prompt = `Bạn là copywriter thời trang cho shop FitMate. Viết bằng tiếng Việt, giọng thân thiện, không phóng đại,
không bịa thông tin ngoài dữ liệu dưới đây. Trả về JSON đúng dạng {"description": string (60-110 từ),
"seoTitle": string (<= 65 ký tự), "seoDescription": string (<= 155 ký tự)}.
Dữ liệu sản phẩm: ${JSON.stringify(facts)}`;
  try {
    const res = await fetchImpl(GEMINI_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.6, maxOutputTokens: 600, responseMimeType: 'application/json', thinkingConfig: { thinkingBudget: 0 } },
      }),
    });
    if (!res.ok) return fallback;
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    const parsed = JSON.parse(text);
    if (!parsed?.description) return fallback;
    return {
      description: String(parsed.description).trim().slice(0, 1200),
      seoTitle: String(parsed.seoTitle || fallback.seoTitle).trim().slice(0, 70),
      seoDescription: String(parsed.seoDescription || fallback.seoDescription).trim().slice(0, 160),
      source: 'gemini',
    };
  } catch {
    return fallback;
  }
}
