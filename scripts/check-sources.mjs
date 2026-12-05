#!/usr/bin/env node
/**
 * Validates the clinical source metadata.
 *
 * Default (offline, used by CI): structural fields, DOI shape, HTTPS links and
 * the age of the last verification date.
 *
 * --online additionally resolves DOIs through the doi.org handle API and
 * requests each web source. Use it locally before a release, not in CI.
 */
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const file = path.resolve(here, '../src/content/sources.json');
const online = process.argv.includes('--online');
const strictAge = process.argv.includes('--strict-age');

const errors = [];
const warnings = [];

function fail(message) {
  errors.push(message);
}

function warn(message) {
  warnings.push(message);
}

const raw = await readFile(file, 'utf8');
let data;
try {
  data = JSON.parse(raw);
} catch (error) {
  console.error(`sources.json is not valid JSON: ${error.message}`);
  process.exit(1);
}

const verifiedAt = data.verifiedAt;
const maxAgeDays = Number.isFinite(data.maxAgeDays) ? data.maxAgeDays : 365;
const sources = Array.isArray(data.sources) ? data.sources : null;

if (!sources || sources.length === 0) fail('sources.json has no sources array.');
if (typeof verifiedAt !== 'string' || Number.isNaN(new Date(verifiedAt).getTime())) {
  fail('verifiedAt must be an ISO date.');
} else {
  const ageDays = Math.floor((Date.now() - new Date(verifiedAt).getTime()) / 86400000);
  if (ageDays > maxAgeDays) {
    const message = `Sources were last verified ${ageDays} days ago (limit ${maxAgeDays}). Re-check the guidance and update verifiedAt.`;
    if (strictAge) fail(message);
    else warn(message);
  }
}

const ids = new Set();
const doiPattern = /^10\.\d{4,9}\/\S+$/;

for (const source of sources ?? []) {
  const id = source.id ?? '(missing id)';
  if (!source.id) fail('A source has no id.');
  if (ids.has(source.id)) fail(`Duplicate source id: ${source.id}.`);
  ids.add(source.id);

  if (!source.label) fail(`${id}: missing label.`);
  if (!source.detail) fail(`${id}: missing detail.`);
  if (!Number.isInteger(source.published)) fail(`${id}: published year must be an integer.`);
  if (typeof source.url !== 'string' || !source.url.startsWith('https://')) {
    fail(`${id}: url must be an absolute https URL.`);
  }
  if (source.doi !== undefined) {
    if (!doiPattern.test(source.doi)) fail(`${id}: doi is not a valid DOI (${source.doi}).`);
    if (source.url !== `https://doi.org/${source.doi}`) {
      fail(`${id}: url should resolve through https://doi.org/${source.doi}.`);
    }
  }
}

if (online) {
  for (const source of sources ?? []) {
    if (source.doi) {
      const url = `https://doi.org/api/handles/${encodeURIComponent(source.doi)}`;
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
        if (!response.ok) fail(`${source.id}: DOI lookup returned HTTP ${response.status}.`);
        else {
          const body = await response.json();
          if (body.responseCode !== 1) fail(`${source.id}: DOI is not registered.`);
        }
      } catch (error) {
        fail(`${source.id}: DOI lookup failed (${error.message}).`);
      }
    }
    try {
      const response = await fetch(source.url, {
        method: 'GET',
        redirect: 'follow',
        signal: AbortSignal.timeout(15000),
      });
      if (response.status === 403 || response.status === 429) {
        warn(`${source.id}: HTTP ${response.status} (bot protection); open it manually.`);
      } else if (!response.ok) {
        fail(`${source.id}: source URL returned HTTP ${response.status}.`);
      }
    } catch (error) {
      fail(`${source.id}: source URL request failed (${error.message}).`);
    }
  }
}

for (const message of warnings) console.warn(`warning: ${message}`);
for (const message of errors) console.error(`error: ${message}`);

if (errors.length > 0) {
  console.error(`\nSource check failed with ${errors.length} error(s).`);
  process.exit(1);
}

console.log(
  `Source check passed: ${sources.length} sources, last verified ${verifiedAt}${
    online ? ', online links resolved' : ' (offline structure only)'
  }.`,
);
