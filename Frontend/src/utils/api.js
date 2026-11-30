import { API_URL } from "../config.js";

export const apiFetch = async (endpoint, options = {}) => {
  const token = localStorage.getItem("vc_token");
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(!isFormData ? { "Content-Type": "application/json" } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const url = endpoint.startsWith("http") ? endpoint : `${API_URL}${endpoint}`;
  const response = await fetch(url, { ...options, headers });

  if (response.status === 401 && token) {
    localStorage.removeItem("vc_token");
    localStorage.removeItem("vc_user");
    window.dispatchEvent(new Event("vibecast:unauthorized"));
  }

  return response;
};