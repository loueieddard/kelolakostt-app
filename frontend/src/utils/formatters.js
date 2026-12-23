const idrFormatter = new Intl.NumberFormat('id-ID');

export function formatRp(value, withSign = false) {
  const raw = Number(value);
  const num = Number.isFinite(raw) ? raw : 0;
  const abs = Math.abs(Math.round(num));
  const formatted = `Rp ${idrFormatter.format(abs)}`;
  if (num < 0) return `-${formatted}`;
  if (withSign && num > 0) return `+${formatted}`;
  return formatted;
}

export function formatNumber(value) {
  const raw = Number(value);
  const num = Number.isFinite(raw) ? raw : 0;
  return idrFormatter.format(Math.round(num));
}

export function formatDateId(dateInput) {
  if (!dateInput) return '-';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}
