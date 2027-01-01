// Checks a 3D model picked in the admin form: one self-contained .glb file that the shop's viewer can open.

/** Vercel takes and sends at most 4.5 MB per request. */
export const MODEL_MAX_BYTES = 4 * 1024 * 1024;

const GLTF_JSON_CHUNK = 0x4e4f534a;

// What the viewer (three.js GLTFLoader with Draco and Meshopt) can read. Files that need anything else, such as
// KTX2 textures, would show an error to shoppers.
const READABLE_EXTENSIONS = new Set([
  'KHR_draco_mesh_compression', 'EXT_meshopt_compression', 'KHR_meshopt_compression', 'KHR_mesh_quantization',
  'EXT_texture_webp', 'EXT_texture_avif', 'KHR_texture_transform', 'EXT_mesh_gpu_instancing', 'KHR_lights_punctual',
  'KHR_materials_unlit', 'KHR_materials_clearcoat', 'KHR_materials_dispersion', 'KHR_materials_ior', 'KHR_materials_sheen',
  'KHR_materials_specular', 'KHR_materials_transmission', 'KHR_materials_iridescence', 'KHR_materials_anisotropy',
  'KHR_materials_volume', 'KHR_materials_emissive_strength', 'EXT_materials_bump',
]);

/** Says in Vietnamese what is wrong with the file, or null when it is fine. */
export function modelFileError(file) {
  if (!Buffer.isBuffer(file) || !file.length) return 'Chưa nhận được file model 3D. Vui lòng chọn lại file .glb.';
  if (file.length > MODEL_MAX_BYTES) return 'File model 3D quá lớn. Vui lòng chọn file dưới 4 MB.';
  if (file.length < 20 || file.toString('latin1', 0, 4) !== 'glTF' || file.readUInt32LE(4) !== 2) {
    return 'Đây không phải file .glb. Trong Blender, hãy chọn File > Export > glTF 2.0 và định dạng glTF Binary (.glb).';
  }
  const jsonEnd = 20 + file.readUInt32LE(12);
  if (file.readUInt32LE(8) !== file.length || file.readUInt32LE(16) !== GLTF_JSON_CHUNK || jsonEnd > file.length) {
    return 'File model 3D bị hỏng hoặc tải chưa đủ. Vui lòng xuất lại từ Blender.';
  }
  let gltf;
  try { gltf = JSON.parse(file.toString('utf8', 20, jsonEnd)); } catch {}
  if (!gltf || typeof gltf !== 'object') return 'File model 3D bị hỏng hoặc tải chưa đủ. Vui lòng xuất lại từ Blender.';
  const list = (value) => (Array.isArray(value) ? value : []);
  if (!list(gltf.meshes).length) return 'File này không có vật thể 3D nào.';
  const outside = [...list(gltf.buffers), ...list(gltf.images)].some((entry) => entry?.uri && !String(entry.uri).startsWith('data:'));
  if (outside) return 'File này còn dùng ảnh nằm ở file khác. Vui lòng xuất lại dạng glTF Binary (.glb) để gộp vào một file.';
  const unknown = list(gltf.extensionsRequired).find((name) => !READABLE_EXTENSIONS.has(name));
  if (unknown) return `Cửa hàng chưa đọc được kiểu nén "${String(unknown).slice(0, 60)}" trong file này. Vui lòng xuất lại từ Blender.`;
  return null;
}
