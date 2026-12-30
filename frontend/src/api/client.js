const RAW_BASE = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
const TOKEN_STORAGE_KEY = 'briefready_auth_token';

let onUnauthorizedCallback = null;

export function setUnauthorizedHandler(handler) {
  onUnauthorizedCallback = typeof handler === 'function' ? handler : null;
}

export function getStoredAuthToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredAuthToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function buildUrl(path) {
  return `${RAW_BASE}${path}`;
}

export class ApiError extends Error {
  constructor(message, status, retryAfter = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

async function request(path, options = {}) {
  const controller = new AbortController();
  const {
    timeoutMs = 45000,
    headers: customHeaders = {},
    skipAuthRedirect = false,
    ...fetchOptions
  } = options;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const token = getStoredAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...customHeaders,
  };

  let response;
  try {
    response = await fetch(buildUrl(path), {
      ...fetchOptions,
      headers,
      signal: controller.signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new ApiError(
        'Request timed out while waiting for the backend API. If the Render service was waking up, please try again.',
        504
      );
    }
    throw new ApiError(
      'Unable to reach the backend API. Please verify the backend service is running.',
      0
    );
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    let detail = `Request failed with status ${response.status}.`;
    try {
      const data = await response.json();
      if (typeof data?.detail === 'string') {
        detail = data.detail;
      } else if (Array.isArray(data?.detail) && data.detail[0]?.msg) {
        detail = data.detail[0].msg;
      }
    } catch {
      // Ignore non-JSON error body
    }
    if (response.status === 401 && !skipAuthRedirect && onUnauthorizedCallback) {
      setStoredAuthToken(null);
      onUnauthorizedCallback(detail);
    }
    const retryHeader = response.headers.get('retry-after');
    const retryAfter = retryHeader ? Number.parseInt(retryHeader, 10) : null;
    throw new ApiError(detail, response.status, Number.isFinite(retryAfter) ? retryAfter : null);
  }

  return response.json();
}

export async function registerUser({ fullName = '', email, password }) {
  const data = await request('/api/auth/register', {
    method: 'POST',
    skipAuthRedirect: true,
    body: JSON.stringify({
      full_name: fullName,
      email,
      password,
    }),
  });
  if (data?.access_token) {
    setStoredAuthToken(data.access_token);
  }
  return data;
}

export async function loginUser({ email, password }) {
  const data = await request('/api/auth/login', {
    method: 'POST',
    skipAuthRedirect: true,
    body: JSON.stringify({ email, password }),
  });
  if (data?.access_token) {
    setStoredAuthToken(data.access_token);
  }
  return data;
}

export function fetchCurrentUser() {
  return request('/api/auth/me', { skipAuthRedirect: true });
}

export async function logoutUser() {
  try {
    if (getStoredAuthToken()) {
      await request('/api/auth/logout', {
        method: 'POST',
        skipAuthRedirect: true,
      });
    }
  } catch {
    // Ignore logout network/expired token errors; local token must still clear
  } finally {
    setStoredAuthToken(null);
  }
}

export function checkHealth() {
  return request('/api/health');
}

export function analyzeRequest(
  rawText,
  { saveToHistory = true, redactPii = true, bypassCache = false } = {}
) {
  return request('/api/analyze', {
    method: 'POST',
    body: JSON.stringify({
      raw_text: rawText,
      save_to_history: saveToHistory,
      redact_pii: redactPii,
      bypass_cache: bypassCache,
    }),
  });
}

export function submitFollowUp(analysisId, replyText, redactPii = true) {
  return request(`/api/analyses/${encodeURIComponent(analysisId)}/follow-up`, {
    method: 'POST',
    body: JSON.stringify({
      reply_text: replyText,
      redact_pii: redactPii,
    }),
  });
}

export function listAnalyses() {
  return request('/api/analyses');
}

export function getAnalysis(analysisId) {
  return request(`/api/analyses/${encodeURIComponent(analysisId)}`);
}

export function updateBrief(analysisId, briefPayload) {
  return request(`/api/analyses/${encodeURIComponent(analysisId)}/brief`, {
    method: 'PATCH',
    body: JSON.stringify(briefPayload),
  });
}

export function createDeliverable(analysisId, title, notes = '') {
  return request(`/api/analyses/${encodeURIComponent(analysisId)}/deliverables`, {
    method: 'POST',
    body: JSON.stringify({ title, notes }),
  });
}

export function updateDeliverable(analysisId, deliverableId, payload) {
  return request(
    `/api/analyses/${encodeURIComponent(analysisId)}/deliverables/${encodeURIComponent(deliverableId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}

export function deleteDeliverable(analysisId, deliverableId) {
  return request(
    `/api/analyses/${encodeURIComponent(analysisId)}/deliverables/${encodeURIComponent(deliverableId)}`,
    {
      method: 'DELETE',
    }
  );
}

export function updateRequirement(analysisId, requirementId, payload) {
  return request(
    `/api/analyses/${encodeURIComponent(analysisId)}/requirements/${encodeURIComponent(requirementId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}

export function updateQuestion(analysisId, questionId, resolved) {
  return request(
    `/api/analyses/${encodeURIComponent(analysisId)}/questions/${encodeURIComponent(questionId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ resolved }),
    }
  );
}

export function deleteAnalysis(analysisId) {
  return request(`/api/analyses/${encodeURIComponent(analysisId)}`, {
    method: 'DELETE',
  });
}
