const RAW_BASE = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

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
  const timeoutMs = options.timeoutMs ?? 45000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetch(buildUrl(path), {
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(options.headers || {}),
      },
      signal: controller.signal,
      ...options,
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
    const retryHeader = response.headers.get('retry-after');
    const retryAfter = retryHeader ? Number.parseInt(retryHeader, 10) : null;
    throw new ApiError(detail, response.status, Number.isFinite(retryAfter) ? retryAfter : null);
  }

  return response.json();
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
