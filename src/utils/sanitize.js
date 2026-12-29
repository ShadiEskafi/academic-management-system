// src/utils/sanitize.js
// دالة مركزية لتطهير النصوص ومنع ثغرات XSS عند استخدام innerHTML

/**
 * تطهير النصوص من أحرف HTML الخطرة لمنع حقن XSS.
 * يجب استخدامها دائماً عند إدراج بيانات المستخدم أو قاعدة البيانات داخل innerHTML.
 *
 * @param {*} str - النص المراد تطهيره
 * @returns {string} النص المُطهَّر الآمن للإدراج في HTML
 */
export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * تطهير مدخلات المستخدم من وسوم الحقن والبروتوكولات الخطرة وموجهات الأحداث
 *
 * @param {*} str - النص المدخل
 * @returns {string} النص المُطهَّر
 */
export function sanitizeInput(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/[<>]/g, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+=/gi, '')
    .trim();
}

/**
 * التحقق الصارم من صحة صيغة وطول البريد الإلكتروني
 *
 * @param {*} email - عنوان البريد الإلكتروني
 * @returns {boolean} هل البريد صالح ومعياري
 */
export function isValidEmail(email) {
  if (!email) return false;
  const str = String(email).trim();
  if (str.length === 0 || str.length > 254) return false;
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  return emailRegex.test(str);
}

/**
 * تعقيم خلايا ملف CSV ضد حقن صيغ Excel (CSV Formula Injection)
 *
 * @param {*} value - قيمة الخلية المراد تصديرها
 * @returns {string} قيمة CSV آمنة ومحاطة بعلامتي اقتباس
 */
export function sanitizeCsvCell(value) {
  if (value === null || value === undefined) return '""';
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * التحقق الصارم من أن الرابط الخارجي يستخدم بروتوكول http أو https فقط.
 *
 * @param {*} rawUrl - الرابط المدخل
 * @returns {string|null} الرابط المعياري الآمن أو null إذا كان غير صالح
 */
export function normalizeSafeExternalUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.href;
  } catch {
    return null;
  }
}

/**
 * تحديد نوع المصدر الخارجي من عنوان URL لعرض أيقونة ووسم مناسبين.
 *
 * @param {string} url - رابط آمن
 * @returns {'youtube'|'drive'|'github'|'pdf'|'link'} نوع المصدر
 */
export function detectResourceKind(url) {
  if (!url) return 'link';
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname.toLowerCase();
    if (host === 'youtu.be' || host.endsWith('youtube.com')) return 'youtube';
    if (host === 'drive.google.com' || host === 'docs.google.com') return 'drive';
    if (host === 'github.com' || host.endsWith('.github.com')) return 'github';
    if (path.endsWith('.pdf')) return 'pdf';
    return 'link';
  } catch {
    return 'link';
  }
}

/**
 * تعقيم وتنظيم قائمة روابط المصادر الخارجية المرتبطة بموضوع دراسي (بحد أقصى 15 رابطاً).
 *
 * @param {Array} list - قائمة المصادر المدخلة
 * @returns {Array<{id: string, title: string, url: string, kind: string}>} القائمة الآمنة
 */
export function sanitizeTopicResources(list) {
  if (!Array.isArray(list)) return [];
  const result = [];
  for (let i = 0; i < list.length && result.length < 15; i += 1) {
    const item = list[i];
    if (!item || typeof item !== 'object') continue;
    const safeUrl = normalizeSafeExternalUrl(item.url);
    if (!safeUrl) continue;
    let fallbackHost = safeUrl;
    try {
      fallbackHost = new URL(safeUrl).hostname.replace(/^www\./, '');
    } catch {}
    const cleanTitle = sanitizeInput(item.title || '').slice(0, 120) || fallbackHost;
    const rawId = typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 80) : `res-${i}-${Date.now()}`;
    result.push({
      id: rawId,
      title: cleanTitle,
      url: safeUrl,
      kind: detectResourceKind(safeUrl),
    });
  }
  return result;
}

