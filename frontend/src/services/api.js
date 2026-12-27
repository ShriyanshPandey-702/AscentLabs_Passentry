const API_BASE = "/api/v1";

export class ApiClientError extends Error {
  constructor(message, status, errors = []) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

export async function apiRequest(path, { method = "GET", body } = {}) {
  const options = {
    method,
    credentials: "include",
    headers: {},
  };

  if (body !== undefined) {
    if (typeof FormData !== "undefined" && body instanceof FormData) {
      options.body = body;
    } else {
      options.headers["Content-Type"] = "application/json";
      options.body = JSON.stringify(body);
    }
  }

  const res = await fetch(`${API_BASE}${path}`, options);
  const payload = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new ApiClientError(
      payload.message || `Request failed (${res.status})`,
      res.status,
      payload.error || []
    );
  }

  return payload;
}
