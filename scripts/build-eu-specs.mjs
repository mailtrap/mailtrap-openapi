#!/usr/bin/env node
import { readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = join(root, 'specs');
const outDir = join(root, 'specs-eu');

const hostRules = [
  [/\b(send|bulk|sandbox)\.api\.mailtrap\.io\b/g, '$1.api.eu.mailtrap.io'],
  [/\binbound\.smtp\.mailtrap\.io\b/g, 'inbound.smtp.eu.mailtrap.io'],
  [/https:\/\/mailtrap\.io(?!\/(?:wp-content|terms|privacy)\b)/g, 'https://eu.mailtrap.io'],
  [/`mailtrap\.io`/g, '`eu.mailtrap.io`'],
  [/\bmailtrap\.live\b/g, 'mailtrap.eu'],
  [/\binbound-mailtrap\.io\b/g, 'inbound-mailtrap.eu'],
];

const regionAwareSampleLangs = new Set(['shell']);

const indentOf = (line) => line.length - line.trimStart().length;

function dropRegionUnawareSamples(source) {
  const out = [];
  let samplesIndent = null;
  let skippingIndent = null;

  for (const line of source.split('\n')) {
    const blank = line.trim() === '';
    const indent = indentOf(line);

    if (samplesIndent !== null && !blank && indent <= samplesIndent && !line.trimStart().startsWith('- ')) {
      samplesIndent = null;
      skippingIndent = null;
    }

    if (samplesIndent !== null) {
      const item = line.match(/^(\s*)- lang: ['"]?([\w#+.-]+)['"]?\s*$/);
      if (item) {
        skippingIndent = regionAwareSampleLangs.has(item[2].toLowerCase()) ? null : item[1].length;
      }
      if (skippingIndent !== null && (blank || indent >= skippingIndent)) continue;
    }

    if (/^\s*x-codeSamples:\s*$/.test(line)) samplesIndent = indent;
    out.push(line);
  }

  return out.join('\n');
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir);

for (const file of readdirSync(srcDir).filter((name) => name.endsWith('.openapi.yml'))) {
  const source = readFileSync(join(srcDir, file), 'utf8');
  const eu = hostRules.reduce((text, [pattern, replacement]) => text.replace(pattern, replacement), dropRegionUnawareSamples(source));
  writeFileSync(join(outDir, file), eu);
}
