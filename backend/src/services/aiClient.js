import axios from 'axios';
import { env } from '../config/env.js';

export const aiHttp = axios.create({
  baseURL: env.aiServiceUrl,
  timeout: 60000,
});

export async function callAiService(method, endpoint, data = undefined, config = {}) {
  try {
    const response = await aiHttp.request({
      method,
      url: endpoint,
      data,
      ...config,
    });
    return response.data;
  } catch (err) {
    if (err.response) {
      const detail =
        err.response.data?.detail ||
        err.response.data?.message ||
        'AI service returned an error.';
      const error = new Error(typeof detail === 'string' ? detail : JSON.stringify(detail));
      error.statusCode = err.response.status >= 400 && err.response.status < 500
        ? err.response.status
        : 502;
      error.code = 'AIServiceError';
      throw error;
    }

    const error = new Error(
      `Python AI/ML service is unreachable at ${env.aiServiceUrl}. Start ai-service before running analyses.`
    );
    error.statusCode = 503;
    error.code = 'AIServiceUnavailable';
    throw error;
  }
}

export async function checkAiServiceHealth() {
  try {
    const res = await aiHttp.get('/health', { timeout: 2500 });
    return { connected: true, ...res.data };
  } catch (err) {
    return { connected: false, error: err.message };
  }
}
