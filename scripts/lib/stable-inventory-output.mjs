import { readFileSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';

// generatedAt is left out, so the caller can carry it over when nothing else changed.
export function contentMatches(existing, nextContent) {
  if (!existing || typeof existing !== 'object') return false;
  return Object.keys(nextContent).every((key) => isDeepStrictEqual(existing[key], nextContent[key]));
}

export function resolveGeneratedAt(jsonPath, content) {
  const existing = readJson(jsonPath);
  return existing && contentMatches(existing, content) ? existing.generatedAt : new Date().toISOString();
}

function readJson(filePath) {
  try {
    return JSON.parse(readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

export async function writeIfChanged(filePath, nextContent) {
  const previous = await readFile(filePath, 'utf8').catch(() => null);
  if (previous === nextContent) return false;
  await writeFile(filePath, nextContent, 'utf8');
  return true;
}
