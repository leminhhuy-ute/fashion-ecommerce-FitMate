// FitMate 5.0 — Photorealistic Generative AI Virtual Try-On Orchestrator
// Runs real OOTDiffusion Generative Virtual Try-On (Upper-body HD + Lower-body DC + Background Preservation)
// via `server/ai/vton_worker.py`, with automatic FitMate 5.0 Credit reservation/refund, budget ceiling guard & caching.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runGeminiBananaTryOn, getActiveGeminiConfig } from './geminiTryOn.mjs';
import { checkPersonPhoto } from './personCheck.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, '..', '..', 'public');
const WORKER_SCRIPT = path.resolve(__dirname, 'vton_worker.py');

// In-memory cache (30 min TTL) so repeated try-on requests return instantly at 0 Credit
const tryOnCache = new Map();
const CACHE_TTL_MS = 30 * 60 * 1000;

/**
 * Resolves either a local `/images/...` path or a base64 `data:image/...` URL to a local file path.
 * Returns `{ filePath, hashSeed, cleanup }` where `cleanup()` deletes any temporary file created.
 */
async function resolveImageToLocalFile(src, prefix = 'img', reqOrigin = '') {
  if (!src || typeof src !== 'string') return null;
  const trimmed = src.trim();

  if (trimmed.startsWith('/images/')) {
    const cleanRel = trimmed.replace(/^\/+/, '');
    const fullPath = path.resolve(PUBLIC_DIR, cleanRel);
    const imagesRoot = path.resolve(PUBLIC_DIR, 'images');
    if (fullPath.startsWith(imagesRoot) && fs.existsSync(fullPath)) {
      const stat = fs.statSync(fullPath);
      return {
        filePath: fullPath,
        hashSeed: `${fullPath}:${stat.size}:${stat.mtimeMs}`,
        cleanup: () => {},
      };
    }

    // On Vercel Serverless Functions, public/ static assets are served by Vercel CDN (not bundled in Lambda).
    // Fetch cleanly from the live deployment origin into /tmp so Gemini HD Photo Try-On works seamlessly!
    const baseOrigin =
      reqOrigin ||
      (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '');
    if (baseOrigin) {
      try {
        const res = await fetch(`${baseOrigin}${trimmed}`, { signal: AbortSignal.timeout(10000) });
        if (res.ok) {
          const buf = Buffer.from(await res.arrayBuffer());
          const ext = path.extname(trimmed) || '.jpg';
          const tmpFile = path.join(
            os.tmpdir(),
            `fitmate_${prefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${ext}`
          );
          fs.writeFileSync(tmpFile, buf);
          const hashSeed = crypto.createHash('sha256').update(buf).digest('hex');
          return {
            filePath: tmpFile,
            hashSeed,
            cleanup: () => {
              try {
                if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
              } catch {}
            },
          };
        }
      } catch {}
    }
    return null;
  }

  const dataUrlMatch = trimmed.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (dataUrlMatch) {
    const mime = dataUrlMatch[1].toLowerCase();
    const ext = mime.includes('png') ? '.png' : mime.includes('webp') ? '.webp' : '.jpg';
    const buf = Buffer.from(dataUrlMatch[2], 'base64');
    if (buf.length < 500 || buf.length > 14 * 1024 * 1024) return null;
    const tmpFile = path.join(
      os.tmpdir(),
      `fitmate_${prefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${ext}`
    );
    fs.writeFileSync(tmpFile, buf);
    const hashSeed = crypto.createHash('sha256').update(buf).digest('hex');
    return {
      filePath: tmpFile,
      hashSeed,
      cleanup: () => {
        try {
          if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
        } catch {}
      },
    };
  }

  return null;
}

function invokePythonVtonWorker(payload) {
  return new Promise((resolve, reject) => {
    const py = spawn('python', [WORKER_SCRIPT], {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });

    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      try {
        py.kill();
      } catch {}
      reject(new Error('Quá thời gian xử lý ghép ảnh AI (110s). Vui lòng thử lại.'));
    }, 110000);

    py.stdout.on('data', (chunk) => {
      stdout += chunk.toString('utf-8');
    });
    py.stderr.on('data', (chunk) => {
      stderr += chunk.toString('utf-8');
    });
    py.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    py.on('close', (code) => {
      clearTimeout(timer);
      // Extract the last valid JSON line from stdout (ignoring any onnxruntime/gradio console chatter)
      const lines = stdout
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.startsWith('{') && l.endsWith('}'));
      const lastJson = lines[lines.length - 1];
      if (!lastJson) {
        return reject(new Error(stderr.slice(-300) || `Worker exited with code ${code}`));
      }
      try {
        const parsed = JSON.parse(lastJson);
        if (!parsed.ok) return reject(new Error(parsed.error || 'Lỗi xử lý ghép ảnh AI'));
        return resolve(parsed);
      } catch (e) {
        return reject(new Error(`Không đọc được kết quả AI: ${e.message}`));
      }
    });

    py.stdin.write(JSON.stringify(payload));
    py.stdin.end();
  });
}

function resolveCutoutIfAvailable(imageSrc) {
  if (!imageSrc || typeof imageSrc !== 'string') return null;
  if (imageSrc.startsWith('/images/catalog/') && imageSrc.endsWith('.jpg')) {
    const rel = imageSrc.replace('/images/catalog/', 'images/cutouts/').replace('.jpg', '.png');
    const fp = path.resolve(PUBLIC_DIR, rel);
    if (fs.existsSync(fp)) return fp;
  }
  return null;
}

export async function runPhotoVirtualTryOn(payload, db, reqOrigin = '') {
  const startedAt = Date.now();
  const {
    personImage,
    productIds = [],
    garmentImageOverrides = {},
    garmentNameOverrides = {},
    customItems = [],
    quality = 'balanced',
    geminiModel,
  } = payload || {};
  const isVercelCloud = process.env.VERCEL === '1';
  const hasGeminiKey = Boolean(getActiveGeminiConfig()?.apiKey);
  const isGeminiMode = quality === 'gemini' || (isVercelCloud && hasGeminiKey);
  const isInstantLocal = quality === 'instant' && !isGeminiMode;

  const personResolved = await resolveImageToLocalFile(personImage, 'person', reqOrigin);
  if (!personResolved) {
    return {
      ok: false,
      status: 400,
      error: 'Ảnh người mẫu không hợp lệ. Vui lòng chọn ảnh mẫu sẵn có, chụp từ camera hoặc tải ảnh JPG/PNG.',
    };
  }

  const cleanupList = [personResolved.cleanup];
  const garments = [];
  const allowedCategories = isGeminiMode
    ? ['top', 'outerwear', 'bottom', 'footwear', 'accessory']
    : ['top', 'outerwear', 'bottom'];

  try {
    for (const pid of productIds) {
      const found = db.products.find((p) => p.id === pid) || db.closet.find((c) => c.id === pid);
      if (!found) continue;
      if (!allowedCategories.includes(found.category)) continue;
      const chosenImgSrc =
        (garmentImageOverrides && typeof garmentImageOverrides[pid] === 'string' && garmentImageOverrides[pid]) ||
        found.image;
      const chosenName =
        (garmentNameOverrides && typeof garmentNameOverrides[pid] === 'string' && garmentNameOverrides[pid]) ||
        found.name;
      const gRes = await resolveImageToLocalFile(chosenImgSrc, `garment_${found.id}`, reqOrigin);
      if (gRes) {
        cleanupList.push(gRes.cleanup);
        garments.push({
          id: found.id,
          name: chosenName,
          category: found.category,
          path: gRes.filePath,
          cutoutPath: resolveCutoutIfAvailable(chosenImgSrc),
          hashSeed: gRes.hashSeed,
        });
      }
    }

    for (const ci of customItems) {
      if (garments.length >= (isGeminiMode ? 5 : 3)) break;
      const gRes = await resolveImageToLocalFile(ci?.image, 'custom_garment', reqOrigin);
      if (gRes) {
        cleanupList.push(gRes.cleanup);
        garments.push({
          id: ci.id || `custom-${garments.length}`,
          name: ci.name || 'Trang phục của bạn',
          category: ci.category || 'top',
          path: gRes.filePath,
          hashSeed: gRes.hashSeed,
        });
      }
    }

    if (garments.length === 0) {
      return {
        ok: false,
        status: 400,
        error: 'Vui lòng chọn ít nhất 1 món Áo, Áo khoác hoặc Quần để mặc thử lên người.',
      };
    }

    const activeGemCfg = isGeminiMode ? getActiveGeminiConfig() : null;
    const effectiveGeminiModel = geminiModel || activeGemCfg?.model || 'gemini-2.5-flash-image';

    // Check cache (0đ & instant on cache hit!)
    const cacheKey = crypto
      .createHash('sha256')
      .update(personResolved.hashSeed)
      .update('|')
      .update(garments.map((g) => `${g.category}:${g.hashSeed}`).sort().join('|'))
      .update('|')
      .update(isGeminiMode ? `gemini:${effectiveGeminiModel}` : quality)
      .digest('hex');

    const cached = tryOnCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
      db.aiBudget.totalQueries += 1;
      db.aiBudget.cacheHits += 1;
      db.telemetry.aiPhotoTryOnSessions = (db.telemetry.aiPhotoTryOnSessions || 0) + 1;
      return {
        ok: true,
        cached: true,
        creditUsed: 0,
        costVnd: 0,
        latencyMs: Date.now() - startedAt,
        imageDataUrl: cached.imageDataUrl,
        modelUsed: cached.modelUsed,
        fallbackUsed: cached.fallbackUsed,
        garmentsApplied: garments.map((g) => ({ id: g.id, name: g.name, category: g.category })),
        disclaimer:
          'Hình ảnh mặc thử trực tuyến giúp bạn tham khảo màu sắc và phom dáng phối đồ. FitMate hỗ trợ đổi size/màu tận nơi trong 15 ngày nếu chưa vừa ý.',
      };
    }

    // The shop's own model photos always show one person, so only the shopper's photo is checked
    if (String(personImage).trim().startsWith('data:')) {
      const check = await checkPersonPhoto({ filePath: personResolved.filePath, hash: personResolved.hashSeed });
      db.aiBudget.spentVnd += check.costVnd;
      if (!check.ok) return { ok: false, status: 422, code: check.code, error: check.error };
    }

    // GOOGLE GEMINI NANO BANANA PHOTOREALISTIC TRY-ON ROUTE
    if (isGeminiMode) {
      const gemRes = await runGeminiBananaTryOn({
        personPath: personResolved.filePath,
        garments,
        preferredModel: effectiveGeminiModel,
      });

      if (!gemRes.ok) {
        return {
          ok: false,
          status: gemRes.status || 502,
          code: gemRes.code || 'GEMINI_ERROR',
          error: gemRes.error,
        };
      }

      const latencyMs = Date.now() - startedAt;
      const estimatedCostVnd = 950;
      db.aiBudget.totalQueries += 1;
      db.aiBudget.spentVnd += estimatedCostVnd;
      db.aiBudget.tier4Count = (db.aiBudget.tier4Count || 0) + 1;
      db.telemetry.aiPhotoTryOnSessions = (db.telemetry.aiPhotoTryOnSessions || 0) + 1;

      for (const g of garments) {
        const prod = db.products.find((p) => p.id === g.id);
        if (prod) prod.tryOnCount = (prod.tryOnCount || 0) + 1;
      }

      const namesSummary = garments.map((g) => g.name.replace(' (Đồ của tôi)', '')).join(' + ');
      db.aiBudget.logs = [
        {
          id: `ailog-${Date.now().toString(36)}`,
          query: `Gemini Nano Banana (${garments.length} món): ${namesSummary.slice(0, 56)}`,
          tier: 4,
          tierLabel: `Gemini · ${gemRes.modelId}`,
          cached: false,
          creditUsed: 0,
          costVnd: estimatedCostVnd,
          latencyMs,
          createdAt: new Date().toISOString(),
        },
        ...(db.aiBudget.logs || []).slice(0, 29),
      ];

      tryOnCache.set(cacheKey, {
        ts: Date.now(),
        imageDataUrl: gemRes.imageDataUrl,
        modelUsed: gemRes.engine,
        fallbackUsed: false,
      });

      return {
        ok: true,
        cached: false,
        creditUsed: 0,
        costVnd: estimatedCostVnd,
        latencyMs,
        imageDataUrl: gemRes.imageDataUrl,
        modelUsed: gemRes.engine,
        fallbackUsed: false,
        garmentsApplied: garments.map((g) => ({ id: g.id, name: g.name, category: g.category })),
        disclaimer:
          'Ảnh mặc thử độ nét cao được dựng bởi Google Gemini Nano Banana. FitMate hỗ trợ đổi size/màu tận nơi trong 15 ngày nếu chưa vừa ý.',
      };
    }

    if (isVercelCloud && !isGeminiMode) {
      return {
        ok: false,
        status: 503,
        code: 'CLOUD_TRYON_NEEDS_GEMINI',
        error:
          'Trên môi trường Cloud Vercel, chế độ ghép ảnh HD sử dụng Google Gemini Nano Banana. Bạn hãy cấu hình GEMINI_API_KEY trong mục Quản trị để bật Ghép ảnh AI HD.',
      };
    }

    // FitMate Budget Ceiling & Credit Governance ('instant' local neural warp is always free!)
    const CREDIT_COST = isInstantLocal ? 0 : 1;
    const RESERVE_COST_VND = isInstantLocal ? 0 : 800;
    const budgetRatio = db.aiBudget.spentVnd / db.aiBudget.monthlyCapVnd;

    if (!isInstantLocal && budgetRatio >= 1) {
      return {
        ok: false,
        status: 429,
        error:
          'Chế độ Mặc thử chi tiết HD đang tạm quá tải — Bạn vui lòng chọn chế độ "Mặc thử nhanh (Miễn phí)" để tiếp tục trải nghiệm nhé!',
        fallbackMode: 'instant',
      };
    }

    if (!isInstantLocal && budgetRatio >= 0.9) {
      return {
        ok: false,
        status: 429,
        error:
          'Hệ thống xử lý HD đang ưu tiên khung giờ cao điểm — Hãy chọn chế độ "Mặc thử nhanh (Miễn phí)" ngay bên dưới để xem ngay không cần chờ!',
        fallbackMode: 'instant',
      };
    }

    if (!isInstantLocal && (db.credits?.balance ?? 0) < CREDIT_COST) {
      return {
        ok: false,
        status: 402,
        error:
          'Bạn đã dùng hết lượt Mặc thử HD trong tháng này. Hãy chọn chế độ "Mặc thử nhanh (Miễn phí)" để tiếp tục ướm đồ không giới hạn!',
        fallbackMode: 'instant',
      };
    }

    // Atomic reserve BEFORE running inference (100% refund on any failure!)
    db.credits.balance -= CREDIT_COST;

    const outputPath = path.join(
      os.tmpdir(),
      `fitmate_vton_out_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.jpg`
    );
    cleanupList.push(() => {
      try {
        if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
      } catch {}
    });

    let workerRes;
    try {
      workerRes = await invokePythonVtonWorker({
        personPath: personResolved.filePath,
        garments: garments.map((g) => ({
          path: g.path,
          cutoutPath: g.cutoutPath || null,
          category: g.category,
          name: g.name,
        })),
        outputPath,
        mode: quality,
        steps: quality === 'high' ? 28 : 22,
      });
    } catch (err) {
      db.credits.balance += CREDIT_COST;
      return {
        ok: false,
        status: 502,
        refunded: true,
        error: `Ghép ảnh AI gặp sự cố tạm thời (${err.message}). Hệ thống đã hoàn trả 100% Credit của bạn.`,
      };
    }

    if (!fs.existsSync(outputPath)) {
      db.credits.balance += CREDIT_COST;
      return {
        ok: false,
        status: 502,
        refunded: true,
        error: 'Không nhận được tệp ảnh kết quả. Hệ thống đã hoàn trả 100% Credit của bạn.',
      };
    }

    const outBuf = fs.readFileSync(outputPath);
    const imageDataUrl = `data:image/jpeg;base64,${outBuf.toString('base64')}`;
    const latencyMs = Date.now() - startedAt;

    // Commit telemetry, budget, and ledger (if fallback local compositor ran, refund credit & charge 0đ!)
    const actualCostVnd = workerRes.fallbackUsed ? 0 : RESERVE_COST_VND;
    const chargedCredits = workerRes.fallbackUsed ? 0 : CREDIT_COST;
    if (workerRes.fallbackUsed) {
      db.credits.balance += CREDIT_COST;
    }
    db.aiBudget.totalQueries += 1;
    db.aiBudget.spentVnd += actualCostVnd;
    db.aiBudget.tier4Count = (db.aiBudget.tier4Count || 0) + 1;
    db.telemetry.aiPhotoTryOnSessions = (db.telemetry.aiPhotoTryOnSessions || 0) + 1;

    for (const g of garments) {
      const prod = db.products.find((p) => p.id === g.id);
      if (prod) prod.tryOnCount = (prod.tryOnCount || 0) + 1;
    }

    const namesSummary = garments.map((g) => g.name.replace(' (Đồ của tôi)', '')).join(' + ');
    if (chargedCredits > 0) {
      db.credits.ledger.unshift({
        id: `led-${Date.now().toString(36)}`,
        task: `Ghép đồ AI lên ảnh: ${namesSummary.slice(0, 58)}`,
        tier: 4,
        creditsDelta: -chargedCredits,
        costVnd: actualCostVnd,
        cached: false,
        createdAt: new Date().toISOString(),
      });
    }
    db.aiBudget.logs = [
      {
        id: `ailog-${Date.now().toString(36)}`,
        query: `Ghép đồ AI (${garments.length} món): ${namesSummary.slice(0, 56)}`,
        tier: 4,
        tierLabel: `Tầng 4 · ${workerRes.engine}`,
        cached: false,
        creditUsed: chargedCredits,
        costVnd: actualCostVnd,
        latencyMs,
        createdAt: new Date().toISOString(),
      },
      ...(db.aiBudget.logs || []).slice(0, 29),
    ];

    // Cache both Cloud Diffusion results and deterministic Instant Cloth-Warp results (separate cacheKey via `quality`)
    if (!workerRes.fallbackUsed || isInstantLocal) {
      tryOnCache.set(cacheKey, {
        ts: Date.now(),
        imageDataUrl,
        modelUsed: workerRes.engine,
        fallbackUsed: Boolean(workerRes.fallbackUsed),
      });
    }

    return {
      ok: true,
      cached: false,
      creditUsed: chargedCredits,
      costVnd: actualCostVnd,
      latencyMs,
      imageDataUrl,
      modelUsed: workerRes.engine,
      fallbackUsed: Boolean(workerRes.fallbackUsed),
      fallbackReason: workerRes.fallbackReason || null,
      garmentsApplied: garments.map((g) => ({ id: g.id, name: g.name, category: g.category })),
      disclaimer: isInstantLocal
        ? 'Hình ảnh ướm thử nhanh giúp bạn hình dung sự kết hợp màu sắc và phom dáng trang phục. Bạn có thể chọn chế độ "Tiêu chuẩn HD" để tái tạo nếp vải sâu hơn.'
        : workerRes.fallbackUsed
        ? 'Máy chủ xử lý HD đang bận nên cửa hàng đã chuyển sang chế độ ướm nhanh và giữ nguyên lượt thử HD cho tài khoản của bạn.'
        : 'Hình ảnh mặc thử trực tuyến hỗ trợ tham khảo phom dáng và màu sắc. FitMate hỗ trợ đổi size/màu tận nơi trong 15 ngày nếu chưa vừa ý.',
    };
  } finally {
    for (const fn of cleanupList) {
      try {
        fn();
      } catch {}
    }
  }
}
