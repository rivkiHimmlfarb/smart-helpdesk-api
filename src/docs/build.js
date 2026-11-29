import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import 'dotenv/config';
import { buildOpenApiDocument } from './openapi.js';

/**
 * סקריפט CLI: מפיק openapi.json מהסכמות.
 * משמש ב-CI — כשל כאן הוא כשל build.
 */
const outPath = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../openapi.json',
);

const document = buildOpenApiDocument();

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, `${JSON.stringify(document, null, 2)}\n`, 'utf8');

process.stdout.write(`OpenAPI document written to ${outPath}\n`);
