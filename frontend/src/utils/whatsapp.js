/**
 * Utilitas normalisasi nomor WhatsApp Indonesia & generator tautan wa.me.
 * Aturan normalisasi:
 * 1. Hapus seluruh karakter selain angka (spasi, -, +, dll.).
 * 2. Jika diawali '0', ubah awalan '0' menjadi '62'.
 * 3. Jika diawali '8', tambahkan '62' di depan.
 */
export function normalizeIndonesianWhatsAppNumber(rawPhone) {
  const digits = String(rawPhone ?? '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith('8')) {
    return `62${digits}`;
  }
  return digits;
}

export function validateWhatsAppNumber(rawPhone) {
  const raw = String(rawPhone ?? '').trim();
  const normalized = normalizeIndonesianWhatsAppNumber(raw);

  if (!normalized) {
    return {
      raw,
      normalized: '',
      isEmpty: true,
      isValid: false,
      reason: 'Nomor WhatsApp penghuni belum diisi.',
    };
  }

  if (normalized.length < 10) {
    return {
      raw,
      normalized,
      isEmpty: false,
      isValid: false,
      reason: 'Nomor WhatsApp belum valid untuk tautan wa.me (minimal 10 digit dengan kode negara 62).',
    };
  }

  if (normalized.length > 16) {
    return {
      raw,
      normalized,
      isEmpty: false,
      isValid: false,
      reason: 'Format nomor WhatsApp melebihi panjang standar internasional.',
    };
  }

  return {
    raw,
    normalized,
    isEmpty: false,
    isValid: true,
    reason: '',
  };
}

export function buildWhatsAppDirectUrl(rawPhone, message) {
  const { normalized, isValid } = validateWhatsAppNumber(rawPhone);
  if (!isValid) return '';
  const text = String(message ?? '');
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

export async function copyTextToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  const copied = document.execCommand('copy');
  document.body.removeChild(textarea);
  if (!copied) {
    throw new Error('Clipboard copy fallback failed');
  }
}
