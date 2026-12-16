import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/server.js';

function startTestServer() {
  const app = createApp();
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

test('GET /api/health returns service status and dependency telemetry', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.service, 'bionova-ai-backend');
    assert.ok(['ok', 'degraded'].includes(data.status));
    assert.equal(typeof data.database.connected, 'boolean');
    assert.equal(typeof data.aiService.connected, 'boolean');
  } finally {
    server.close();
  }
});

test('Protected endpoints reject unauthenticated requests or report DB unavailable cleanly', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const protectedRoutes = [
      '/api/dashboard/statistics',
      '/api/drug-discovery/history',
      '/api/mutation/history',
      '/api/therapy/history',
      '/api/admet/history',
      '/api/crispr/history',
      '/api/cell-gene-therapy/history',
      '/api/research/documents',
      '/api/reports',
      '/api/datasets',
    ];

    for (const route of protectedRoutes) {
      const res = await fetch(`${baseUrl}${route}`);
      assert.ok(
        res.status === 401 || res.status === 503,
        `Expected 401 or 503 for ${route}, got ${res.status}`
      );
    }
  } finally {
    server.close();
  }
});

test('Unknown route returns 404 JSON', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const res = await fetch(`${baseUrl}/api/non-existent-route`);
    assert.equal(res.status, 404);
    const data = await res.json();
    assert.equal(data.error, 'NotFound');
  } finally {
    server.close();
  }
});
