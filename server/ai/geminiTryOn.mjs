// FitMate — Google Gemini Native Image Editing ("Nano Banana") Photorealistic Virtual Try-On
// Supports:
//  - gemini-2.5-flash-image           (Nano Banana · Nhanh & tiết kiệm ~$0.039/ảnh)
//  - gemini-nano-banana-2.1           (Nano Banana 2.1 · Độ nét & giữ phom vải cao)
//  - gemini-3-pro-image               (Nano Banana Pro · Chất lượng Lookbook Studio)

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const ENV_LOCAL_PATH =
  process.env.VERCEL === '1'
    ? path.join(os.tmpdir(), '.fitmate-env.local')
    : path.join(ROOT_DIR, '.env.local');
const ENV_PATH = path.join(ROOT_DIR, '.env');

export const GEMINI_IMAGE_MODELS = [
  {
    id: 'gemini-2.5-flash-image',
    label: 'Nano Banana (Gemini 2.5 Flash Image)',
    badge: 'Nhanh · ~950đ/ảnh',
  },
  {
    id: 'gemini-nano-banana-2.1',
    label: 'Nano Banana 2.1',
    badge: 'Cân bằng · Giữ phom tốt',
  },
  {
    id: 'gemini-3-pro-image',
    label: 'Nano Banana Pro (Gemini 3 Pro Image)',
    badge: 'Lookbook Studio HD',
  },
];

let runtimeApiKey = '';
let runtimePreferredModel = 'gemini-2.5-flash-image';

function readEnvFileKey(filePath, keyName) {
  try {
    if (!fs.existsSync(filePath)) return '';
    const raw = fs.readFileSync(filePath, 'utf-8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const k = trimmed.slice(0, eq).trim();
      if (k !== keyName) continue;
      let val = trimmed.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      return val.trim();
    }
  } catch {}
  return '';
}

export function getActiveGeminiConfig() {
  const fromLocal = readEnvFileKey(ENV_LOCAL_PATH, 'GEMINI_API_KEY');
  const fromDotEnv = readEnvFileKey(ENV_PATH, 'GEMINI_API_KEY');
  const fromProcess = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();

  const apiKey = runtimeApiKey || fromLocal || fromDotEnv || fromProcess;
  const source = runtimeApiKey
    ? 'runtime'
    : fromLocal
    ? '.env.local'
    : fromDotEnv
    ? '.env'
    : fromProcess
    ? 'system_env'
    : 'none';

  const savedModel =
    readEnvFileKey(ENV_LOCAL_PATH, 'GEMINI_IMAGE_MODEL') ||
    process.env.GEMINI_IMAGE_MODEL ||
    runtimePreferredModel;
  const validModel = GEMINI_IMAGE_MODELS.some((m) => m.id === savedModel)
    ? savedModel
    : 'gemini-2.5-flash-image';

  return {
    apiKey,
    hasKey: Boolean(apiKey),
    maskedKey: apiKey ? `${apiKey.slice(0, 6)}••••${apiKey.slice(-4)}` : null,
    source,
    model: validModel,
    models: GEMINI_IMAGE_MODELS,
  };
}

export function saveGeminiConfig({ apiKey, model }) {
  const lines = [];
  if (fs.existsSync(ENV_LOCAL_PATH)) {
    const existing = fs.readFileSync(ENV_LOCAL_PATH, 'utf-8').split(/\r?\n/);
    for (const line of existing) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (trimmed.startsWith('GEMINI_API_KEY=') || trimmed.startsWith('GEMINI_IMAGE_MODEL=')) continue;
      lines.push(line);
    }
  }

  const current = getActiveGeminiConfig();
  const nextKey = typeof apiKey === 'string' && apiKey.trim() ? apiKey.trim() : current.apiKey;
  const nextModel =
    typeof model === 'string' && GEMINI_IMAGE_MODELS.some((m) => m.id === model)
      ? model
      : current.model;

  if (nextKey) {
    runtimeApiKey = nextKey;
    lines.push(`GEMINI_API_KEY=${nextKey}`);
  }
  runtimePreferredModel = nextModel;
  lines.push(`GEMINI_IMAGE_MODEL=${nextModel}`);

  try {
    fs.writeFileSync(ENV_LOCAL_PATH, lines.join('\n') + '\n', 'utf-8');
  } catch {
    // On read-only serverless environments, runtimeApiKey remains active in memory
  }
  return getActiveGeminiConfig();
}

export function fileToInlinePart(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const mimeType =
    ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  const buf = fs.readFileSync(filePath);
  return {
    inlineData: {
      mimeType,
      data: buf.toString('base64'),
    },
  };
}

// Shop names say who a garment is sold to ("Áo Kiểu Nữ"), which can push the model to redraw the person
function garmentPromptName(name) {
  return String(name || '')
    .replace(/(^|\s)(?:nam|nữ)(?=[\s,()]|$)/giu, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildTryOnPrompt(garments) {
  const slotDesc = {
    top: 'UPPER-BODY TOP (T-shirt, polo, shirt, blouse, or knit top)',
    outerwear: 'OUTERWEAR LAYER (jacket, blazer, overshirt, or coat worn naturally over the outfit)',
    bottom: 'LOWER-BODY GARMENT (jeans, trousers, chinos, skirt, or shorts)',
    footwear: 'FOOTWEAR (shoes/sneakers/loafers worn naturally on both feet)',
    accessory: 'FASHION ACCESSORY (bag, cap, belt, or eyewear worn naturally)',
  };

  const lines = garments.map((g, idx) => {
    const imgNum = idx + 2;
    const role = slotDesc[g.category] || 'GARMENT';
    return `- Image ${imgNum}: ${role} — "${garmentPromptName(g.name)}". CLOTHING REFERENCE ONLY. Transfer its EXACT fabric color, texture, weave, pattern/print, collar/lapel shape, sleeve length, buttons/zippers, and silhouette.`;
  });

  const hasUpper = garments.some((g) => g.category === 'top' || g.category === 'outerwear');
  const hasLower = garments.some((g) => g.category === 'bottom');
  const hasShoes = garments.some((g) => g.category === 'footwear');

  const keepParts = [
    'EXACT face, facial expression, hairstyle, skin tone, ear/neck details, body proportions, height, and natural pose',
    'EXACT studio background, lighting direction, floor shadow, camera distance, and vertical 3:4 full-body framing',
  ];
  if (!hasUpper) keepParts.push('their original upper-body clothing untouched');
  if (!hasLower) keepParts.push('their original trousers/pants/skirt untouched');
  if (!hasShoes) keepParts.push('their original shoes/footwear untouched');

  return [
    'You are an expert e-commerce fashion studio photographer performing a seamless, 100% photorealistic Virtual Try-On edit.',
    '',
    'Input images:',
    '- Image 1: The target person (base full-body portrait). This is the ONLY person allowed in the output.',
    ...lines,
    '',
    'Strict editing rules:',
    `1. PRESERVE IDENTITY & SCENE: Keep Image 1's ${keepParts.join('; ')}.`,
    '   The output person must be recognizably the same individual as Image 1, with the same gender, face, hair, body shape and skin tone, even when a garment is usually sold to another gender.',
    '   Reference images may show a different person wearing the garment. Ignore that person completely: never copy their face, hair, gender, body, skin, pose, background, or any other clothing they wear.',
    '   If a garment is cut for a different body type, adapt the garment to the body in Image 1. Never adapt the body to the garment.',
    '2. TAILORED REALISTIC FIT: Dress the person in Image 1 wearing ALL specified reference garments so they fit snugly and naturally on their real body — with authentic fabric drape, natural chest/shoulder/waist creases, realistic collar sitting cleanly around the real neck, and natural contact shadows.',
    '3. REAL ARMS & HANDS: If replacing a long-sleeve or rolled-sleeve shirt with a short-sleeve T-shirt/polo/blouse, generate realistic bare upper arms matching the person\'s exact forearm skin tone and lighting seamlessly. Keep the person\'s real hands (including any hand tucked in a pocket or resting at the hip) completely natural and anatomically accurate.',
    '4. LAYERED HARMONY: If both an inner top and an outerwear jacket are provided, layer the jacket naturally open or fitted over the top. Make the top hem meet the trouser waistband cleanly (relaxed untucked or neatly tailored as appropriate for the garment).',
    '5. OUTPUT FORMAT: Output ONLY the single final edited full-body photograph matching Image 1\'s framing and studio lighting. Zero text, zero labels, zero split screens, zero watermarks, zero extra limbs.',
  ].join('\n');
}

function classifyGeminiError(status, errMsg) {
  const lower = String(errMsg || '').toLowerCase();
  if (
    status === 429 &&
    (lower.includes('limit: 0') || lower.includes('free_tier') || lower.includes('quota'))
  ) {
    return {
      code: 'GEMINI_QUOTA_ZERO',
      message:
        'Gemini API Key hiện tại đang ở gói miễn phí (Google đặt limit = 0 cho model tạo ảnh Nano Banana). Hãy bật thanh toán Pay-as-you-go tại aistudio.google.com (~950đ/ảnh) hoặc dán API Key đã bật billing vào nút "Cài đặt Gemini" bên dưới.',
    };
  }
  if (status === 400 || status === 401 || status === 403 || lower.includes('api key')) {
    return {
      code: 'GEMINI_KEY_INVALID',
      message:
        'Gemini API Key không hợp lệ hoặc chưa được cấp quyền truy cập model tạo ảnh. Vui lòng kiểm tra lại key tại aistudio.google.com/apikey.',
    };
  }
  if (status === 503 || lower.includes('unavailable') || lower.includes('overloaded')) {
    return {
      code: 'GEMINI_BUSY',
      message:
        'Máy chủ Google Gemini Nano Banana đang tạm quá tải trong giây lát. Vui lòng bấm thử lại sau vài giây.',
    };
  }
  return {
    code: 'GEMINI_ERROR',
    message: `Google Gemini trả về lỗi (${status}): ${String(errMsg || 'Không rõ nguyên nhân').slice(0, 180)}`,
  };
}

export async function probeGeminiKeyLive(overrideKey, overrideModel) {
  const cfg = getActiveGeminiConfig();
  const key = (overrideKey || cfg.apiKey || '').trim();
  const model = overrideModel || cfg.model || 'gemini-2.5-flash-image';

  if (!key) {
    return {
      ok: false,
      status: 'no_key',
      code: 'GEMINI_KEY_REQUIRED',
      message: 'Chưa cấu hình GEMINI_API_KEY. Hãy dán API Key từ Google AI Studio để dùng ghép ảnh Nano Banana.',
    };
  }

  try {
    // Lightweight text/config probe against the exact image model endpoint (minimal token cost)
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}`,
      { method: 'GET', headers: { 'x-goog-api-key': key }, signal: AbortSignal.timeout(8000) }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const classified = classifyGeminiError(res.status, data?.error?.message);
      return { ok: false, status: 'error', ...classified };
    }
    return {
      ok: true,
      status: 'ready',
      model,
      displayName: data.displayName || model,
      message: `Kết nối thành công tới ${data.displayName || model}!`,
    };
  } catch (err) {
    return {
      ok: false,
      status: 'network_error',
      code: 'GEMINI_NETWORK',
      message: `Không thể kết nối Google Gemini API (${err.message}).`,
    };
  }
}

// Each photo is labelled right before it, so a person in a product photo is not mistaken for the target
export function buildTryOnParts(personPath, garments) {
  return [
    { text: buildTryOnPrompt(garments) },
    { text: 'Image 1 — TARGET PERSON to keep unchanged:' },
    fileToInlinePart(personPath),
    ...garments.flatMap((g, idx) => [
      { text: `Image ${idx + 2} — CLOTHING REFERENCE ONLY (ignore any person shown):` },
      fileToInlinePart(g.path),
    ]),
    { text: 'Now edit Image 1: same person, same face, same gender, same hair, same body and pose. Change only the clothing listed above.' },
  ];
}

export async function runGeminiBananaTryOn({ personPath, garments, preferredModel }) {
  const cfg = getActiveGeminiConfig();
  const apiKey = cfg.apiKey;
  if (!apiKey) {
    return {
      ok: false,
      status: 400,
      code: 'GEMINI_KEY_REQUIRED',
      error:
        'Chưa có Google Gemini API Key. Bấm nút "Cài đặt Gemini" bên dưới để dán API Key từ aistudio.google.com và trải nghiệm ghép ảnh Nano Banana siêu thật!',
    };
  }

  const primaryModel =
    preferredModel && GEMINI_IMAGE_MODELS.some((m) => m.id === preferredModel)
      ? preferredModel
      : cfg.model;

  // Build ordered cascade starting with user's chosen Nano Banana model
  const cascade = [
    primaryModel,
    // Pro costs about four times as much per photo, so it only runs when it was chosen
    ...GEMINI_IMAGE_MODELS.map((m) => m.id).filter((id) => id !== primaryModel && id !== 'gemini-3-pro-image'),
  ];

  const parts = buildTryOnParts(personPath, garments);

  let lastErr = null;

  for (const model of cascade) {
    const t0 = Date.now();
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          signal: AbortSignal.timeout(55000),
          body: JSON.stringify({
            contents: [{ role: 'user', parts }],
            generationConfig: {
              responseModalities: ['IMAGE'],
              imageConfig: {
                aspectRatio: '3:4',
              },
            },
          }),
        }
      );

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const errMsg = data?.error?.message || `HTTP ${res.status}`;
        lastErr = { status: res.status, ...classifyGeminiError(res.status, errMsg) };
        // If invalid key or free-tier quota=0, don't waste time retrying other models on the same unbilled key
        if (lastErr.code === 'GEMINI_KEY_INVALID') break;
        if (lastErr.code === 'GEMINI_QUOTA_ZERO') {
          // Try next model only once in case one variant has quota, else break after 2 tries
          if (model !== cascade[0]) break;
        }
        continue;
      }

      const candParts = data?.candidates?.[0]?.content?.parts || [];
      const imgPart = candParts.find((p) => p?.inlineData?.data);
      if (!imgPart) {
        const blockReason =
          data?.promptFeedback?.blockReason ||
          data?.candidates?.[0]?.finishReason ||
          'EMPTY_IMAGE';
        lastErr = {
          status: 502,
          code: 'GEMINI_NO_IMAGE',
          message: `Gemini không trả về ảnh cho tổ hợp này (${blockReason}). Hãy thử ảnh chụp sáng rõ hơn.`,
        };
        continue;
      }

      const mimeType = imgPart.inlineData.mimeType || 'image/jpeg';
      const imageDataUrl = `data:${mimeType};base64,${imgPart.inlineData.data}`;
      const modelMeta = GEMINI_IMAGE_MODELS.find((m) => m.id === model);

      return {
        ok: true,
        imageDataUrl,
        mimeType,
        modelId: model,
        engine: `Google ${modelMeta?.label || model}`,
        elapsedMs: Date.now() - t0,
      };
    } catch (err) {
      lastErr = {
        status: 504,
        code: 'GEMINI_TIMEOUT',
        message: `Kết nối Google Gemini bị gián đoạn (${err.message}). Vui lòng thử lại.`,
      };
    }
  }

  return {
    ok: false,
    status: lastErr?.status || 502,
    code: lastErr?.code || 'GEMINI_ERROR',
    error: lastErr?.message || 'Không thể kết nối Google Gemini Nano Banana lúc này.',
  };
}
