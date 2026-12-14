export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

export class ApiRequestError extends Error {
  constructor(message, { status = 0, code = 'UNKNOWN_ERROR', details = null, isNetworkError = false } = {}) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.isNetworkError = isNetworkError;
  }
}

/**
 * Wrapper fetch standar ke backend KOSTNARA dengan deteksi server offline & error terstruktur.
 */
export async function apiRequest(endpoint, { method = 'GET', body, signal } = {}) {
  const url = `${API_BASE_URL}${endpoint}`;
  const headers = {
    Accept: 'application/json',
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') {
      throw err;
    }
    throw new ApiRequestError(
      `Tidak dapat terhubung ke server backend KOSTNARA (${API_BASE_URL}). Pastikan server backend sudah menyala dengan menjalankan "npm run start" di folder backend/.`,
      {
        status: 0,
        code: 'BACKEND_OFFLINE',
        isNetworkError: true,
      }
    );
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok || (payload && payload.success === false)) {
    const errObj = payload?.error || {};
    const detailText = Array.isArray(errObj.details)
      ? errObj.details.map((d) => `${d.field}: ${d.message}`).join(' • ')
      : '';
    const message =
      [errObj.message || `Permintaan gagal (HTTP ${response.status})`, detailText]
        .filter(Boolean)
        .join(' — ');

    throw new ApiRequestError(message, {
      status: response.status,
      code: errObj.code || `HTTP_${response.status}`,
      details: errObj.details || null,
      isNetworkError: false,
    });
  }

  return payload;
}
