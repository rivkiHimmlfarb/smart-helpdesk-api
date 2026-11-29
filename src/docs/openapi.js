// טוען את הרחבת Zod לפני בניית המסמך
import './zod-openapi.js';

import { OpenApiGeneratorV3 } from '@asteasolutions/zod-to-openapi';
import { registry } from './registry.js';

/**
 * בונה את מסמך ה-OpenAPI מתוך הסכמות הרשומות.
 * ה-OpenAPI נגזר מהסכמות ואינו נכתב ביד.
 */
export function buildOpenApiDocument() {
  const generator = new OpenApiGeneratorV3(registry.definitions);
  return generator.generateDocument({
    openapi: '3.0.3',
    info: {
      title: 'Smart Helpdesk API',
      version: '1.0.0',
      description: 'API לניהול קריאות שירות',
    },
    servers: [{ url: '/api' }],
  });
}
