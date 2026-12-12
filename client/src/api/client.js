// Every call to the backend goes through this file.
// The base URL comes from VITE_API_URL, defaulting to the node-react backend.
import { useMemo } from 'react';
import { useSession } from '../auth/SessionProvider.jsx';

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3001').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// Low-level request helper. `body` may be a plain object (sent as JSON) or FormData.
export async function request(path, { method = 'GET', body, token, onUnauthorized, signal } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(`${API_URL}${path}`, { method, headers, body: payload, signal });
  } catch {
    throw new ApiError(0, 'network_error', 'Could not reach the server. Is it running on ' + API_URL + '?');
  }

  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && token && onUnauthorized) onUnauthorized();
    throw new ApiError(res.status, data?.error || 'error', data?.message || `Request failed (${res.status})`);
  }
  return data;
}

// Public auth calls (no token yet).
export const authApi = {
  signup: (name, email, password) => request('/auth/signup', { method: 'POST', body: { name, email, password } }),
  login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }),
  me: (token) => request('/auth/me', { token }),
  logout: (token) => request('/auth/logout', { method: 'POST', token }),
};

// API functions bound to the current session token.
// A 401 on any of these clears the session (SessionProvider then redirects to /login).
export function useApi() {
  const { accessToken, handleUnauthorized } = useSession();
  return useMemo(() => {
    const call = (path, opts = {}) => request(path, { ...opts, token: accessToken, onUnauthorized: handleUnauthorized });
    return {
      languages: () => request('/languages').then((d) => d.languages),
      listMeetings: () => call('/meetings').then((d) => d.meetings),
      createMeeting: (formData, signal) => call('/meetings', { method: 'POST', body: formData, signal }),
      getMeeting: (id) => call(`/meetings/${id}`),
      renameMeeting: (id, title) => call(`/meetings/${id}`, { method: 'PUT', body: { title } }),
      deleteMeeting: (id) => call(`/meetings/${id}`, { method: 'DELETE' }),
      retryMeeting: (id, language) =>
        call(`/meetings/${id}/retry`, { method: 'POST', body: language ? { language } : undefined }),
      renameSpeaker: (id, key, name) =>
        call(`/meetings/${id}/speakers/${encodeURIComponent(key)}`, { method: 'PUT', body: { name } }),
      audioUrl: (id, track) =>
        `${API_URL}/meetings/${id}/audio/${track}?token=${encodeURIComponent(accessToken || '')}`,
    };
  }, [accessToken, handleUnauthorized]);
}
