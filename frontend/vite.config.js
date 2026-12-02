import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ isPreview }) => {
  const config = { plugins: [react()] };
  if (!isPreview) return config;

  const apiUrl = new URL(process.env.WEB_ORIGIN);
  apiUrl.port = '3443';
  const socketUrl = new URL(apiUrl);
  socketUrl.protocol = 'wss:';

  const contentSecurityPolicy = [
    "default-src 'self'",
    `connect-src 'self' ${apiUrl.origin} ${socketUrl.origin}`,
    "style-src 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'none'",
    "form-action 'self'",
  ].join('; ');

  return {
    ...config,
    appType: 'mpa',
    preview: {
      host: '0.0.0.0',
      port: 8443,
      strictPort: true,
      https: {
        key: readFileSync('/tls/server.key'),
        cert: readFileSync('/tls/server.crt'),
        minVersion: 'TLSv1.2',
      },
      headers: {
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'Content-Security-Policy': contentSecurityPolicy,
      },
    },
  };
});
