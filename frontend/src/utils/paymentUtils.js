const MAX_RAW_QRIS_FILE_BYTES = 10 * 1024 * 1024;
const MAX_QRIS_WIDTH = 600;
const MAX_QRIS_HEIGHT = 1200;
const DEFAULT_QRIS_QUALITY = 0.8;
const MAX_STORED_DATA_URL_LENGTH = 450 * 1024;

export const PAYMENT_METHOD_OPTIONS = ['Transfer Bank', 'QRIS', 'Tunai'];

export function isValidQrisDataUrl(value) {
  if (typeof value !== 'string') return false;
  return /^data:image\/(webp|jpeg|jpg|png);base64,[A-Za-z0-9+/=]+$/i.test(value.trim());
}

export function hasBankPaymentInfo(profile) {
  if (!profile || typeof profile !== 'object') return false;
  return Boolean(
    String(profile.bankName || '').trim() ||
      String(profile.bankAccountNumber || '').trim()
  );
}

export function hasQrisImage(profile) {
  if (!profile || typeof profile !== 'object') return false;
  return isValidQrisDataUrl(profile.qrisImage);
}

export function hasAnyPaymentMethod(profile) {
  return hasBankPaymentInfo(profile) || hasQrisImage(profile);
}

export function getDefaultPaymentMethod(profile) {
  if (hasBankPaymentInfo(profile)) return 'Transfer Bank';
  if (hasQrisImage(profile)) return 'QRIS';
  return 'Tunai';
}

export function formatBankTransferSummary(source) {
  if (!source || typeof source !== 'object') return '';
  const bankName = String(source.bankName || '').trim();
  const accountNumber = String(source.bankAccountNumber || '').trim();
  const accountHolder = String(source.bankAccountHolder || '').trim();

  if (!bankName && !accountNumber) return '';

  const parts = [];
  if (bankName && accountNumber) {
    parts.push(`${bankName}: ${accountNumber}`);
  } else if (bankName) {
    parts.push(bankName);
  } else {
    parts.push(accountNumber);
  }

  if (accountHolder) {
    parts.push(`a.n. ${accountHolder}`);
  }

  return parts.join(' ');
}

export function buildPaymentMethodWhatsAppLines(profile) {
  if (!profile || typeof profile !== 'object') return [];
  const bankName = String(profile.bankName || '').trim();
  const accountNumber = String(profile.bankAccountNumber || '').trim();
  const accountHolder = String(profile.bankAccountHolder || '').trim();
  const hasBank = Boolean(bankName || accountNumber);
  const hasQris = hasQrisImage(profile);
  const note = String(profile.defaultPaymentNote || '').trim();

  if (!hasBank && !hasQris) {
    return note ? ['', `Catatan Pembayaran: ${note}`] : [];
  }

  const lines = ['', 'Metode Pembayaran:'];
  if (hasBank) {
    const bankLabel = bankName ? `Transfer ${bankName}` : 'Transfer Bank';
    const accountSegment = accountNumber ? `: ${accountNumber}` : '';
    const holderSegment = accountHolder ? ` a.n. ${accountHolder}` : '';
    lines.push(`• ${bankLabel}${accountSegment}${holderSegment}`);
  }
  if (hasQris) {
    lines.push('• QRIS tersedia (silakan balas pesan ini jika ingin scan QRIS)');
  }
  if (note) {
    lines.push(`Catatan: ${note}`);
  }
  return lines;
}

export function resolveReceiptPaymentInfo(receipt, kostProfile) {
  const rawMethod =
    receipt && typeof receipt.paymentMethod === 'string'
      ? receipt.paymentMethod.trim()
      : '';

  if (!rawMethod) {
    return {
      methodLabel: 'Tidak tercatat',
      bankDetail: '',
      displayText: 'Tidak tercatat',
      isFallback: true,
    };
  }

  const isBankTransfer = rawMethod.toLowerCase().includes('transfer bank');
  let bankDetail = '';

  if (isBankTransfer) {
    const snapshotSummary = formatBankTransferSummary(receipt?.paymentBankDetails);
    bankDetail = snapshotSummary || formatBankTransferSummary(kostProfile);
  }

  return {
    methodLabel: rawMethod,
    bankDetail,
    displayText: bankDetail ? `${rawMethod} (${bankDetail})` : rawMethod,
    isFallback: false,
  };
}

export function estimateDataUrlSizeKb(dataUrl) {
  if (typeof dataUrl !== 'string') return 0;
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return 0;
  const base64Length = dataUrl.length - commaIdx - 1;
  return Math.max(1, Math.round((base64Length * 0.75) / 1024));
}

export function getDataUrlMimeType(dataUrl) {
  if (typeof dataUrl !== 'string') return '';
  const match = dataUrl.match(/^data:(image\/[a-z0-9.+-]+);base64,/i);
  return match ? match[1].toLowerCase() : '';
}

function loadImageElement(objectUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error('Gambar QRIS tidak dapat dibaca. Pilih berkas JPG, PNG, atau WebP yang valid.'));
    img.src = objectUrl;
  });
}

function encodeCanvasImage(canvas, quality) {
  // Prefer WebP for smaller localStorage footprint; fall back to JPEG when browser lacks WebP encode
  const webpDataUrl = canvas.toDataURL('image/webp', quality);
  if (webpDataUrl.startsWith('data:image/webp;base64,')) {
    return { dataUrl: webpDataUrl, mimeType: 'image/webp' };
  }
  return {
    dataUrl: canvas.toDataURL('image/jpeg', quality),
    mimeType: 'image/jpeg',
  };
}

/**
 * Resize and compress a QRIS image on the client via <canvas> (max width 600px, quality 0.8)
 * before persisting to localStorage.
 */
export async function compressQrisImage(
  file,
  { maxWidth = MAX_QRIS_WIDTH, maxHeight = MAX_QRIS_HEIGHT, quality = DEFAULT_QRIS_QUALITY } = {}
) {
  if (!file) {
    throw new Error('Pilih berkas gambar QRIS terlebih dahulu.');
  }
  if (!file.type || !file.type.startsWith('image/')) {
    throw new Error('Berkas harus berupa gambar (PNG, JPG, atau WebP).');
  }
  if (file.type === 'image/svg+xml') {
    throw new Error('Format SVG tidak didukung untuk QRIS. Unggah gambar PNG, JPG, atau WebP.');
  }
  if (file.size > MAX_RAW_QRIS_FILE_BYTES) {
    throw new Error('Ukuran berkas gambar maksimal 10 MB sebelum dikompresi.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const naturalWidth = img.naturalWidth || img.width;
    const naturalHeight = img.naturalHeight || img.height;

    if (!naturalWidth || !naturalHeight) {
      throw new Error('Dimensi gambar tidak valid.');
    }

    let scale = 1;
    if (naturalWidth > maxWidth) {
      scale = Math.min(scale, maxWidth / naturalWidth);
    }
    if (naturalHeight * scale > maxHeight) {
      scale = Math.min(scale, maxHeight / naturalHeight);
    }

    const targetWidth = Math.max(1, Math.round(naturalWidth * scale));
    const targetHeight = Math.max(1, Math.round(naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser tidak mendukung pemrosesan kanvas untuk kompresi gambar.');
    }

    // Fill white background so transparent PNG QR codes stay scannable
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    let encoded = encodeCanvasImage(canvas, quality);

    if (encoded.dataUrl.length > MAX_STORED_DATA_URL_LENGTH) {
      encoded = encodeCanvasImage(canvas, 0.7);
    }
    if (encoded.dataUrl.length > MAX_STORED_DATA_URL_LENGTH) {
      encoded = {
        dataUrl: canvas.toDataURL('image/jpeg', 0.72),
        mimeType: 'image/jpeg',
      };
    }

    if (!isValidQrisDataUrl(encoded.dataUrl)) {
      throw new Error('Gagal mengompresi gambar QRIS. Coba unggah berkas gambar lain.');
    }

    return {
      dataUrl: encoded.dataUrl,
      width: targetWidth,
      height: targetHeight,
      mimeType: encoded.mimeType,
      sizeKb: estimateDataUrlSizeKb(encoded.dataUrl),
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function buildQrisDownloadFilename(kostName, dataUrl) {
  const slug =
    String(kostName || 'kos')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'kos';
  const mime = getDataUrlMimeType(dataUrl);
  const ext = mime === 'image/webp' ? 'webp' : mime === 'image/png' ? 'png' : 'jpg';
  return `qris-${slug}.${ext}`;
}

export function downloadDataUrlImage(dataUrl, filename) {
  if (!isValidQrisDataUrl(dataUrl)) {
    throw new Error('Gambar QRIS tidak tersedia untuk diunduh.');
  }
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename || 'qris-kos.webp';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
