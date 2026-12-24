import { access, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateProjects } from './projects.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const errors = [];
const warnings = [];

async function exists(file) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

function requireValue(value, label) {
  if (!value || String(value).trim() === '') errors.push(`${label} is required.`);
}

async function checkOnlineLinks(readme) {
  const urls = [...new Set([...readme.matchAll(/href="(https:\/\/[^"#]+)"/g)].map((match) => match[1]))];
  for (const url of urls) {
    try {
      let response = await fetch(url, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(12000) });
      if (response.status === 405) {
        response = await fetch(url, { method: 'GET', redirect: 'follow', signal: AbortSignal.timeout(12000) });
      }
      if (response.status === 403 || response.status === 429) {
        warnings.push(`Rate limited while checking ${url}.`);
      } else if (!response.ok) {
        errors.push(`External link returned ${response.status}: ${url}`);
      }
    } catch (error) {
      warnings.push(`Could not check ${url}: ${error.message}`);
    }
  }
}

async function main() {
  const config = JSON.parse(await readFile(path.join(HERE, 'config.json'), 'utf8'));
  const metrics = JSON.parse(await readFile(path.join(HERE, 'data', 'metrics.json'), 'utf8'));
  const readme = await readFile(path.join(ROOT, 'README.md'), 'utf8');

  requireValue(config.profile.username, 'profile.username');
  requireValue(config.profile.displayName, 'profile.displayName');
  requireValue(config.profile.handle, 'profile.handle');
  requireValue(config.profile.role, 'profile.role');
  requireValue(config.profile.email, 'profile.email');
  if (config.profile.bio.length > 160) errors.push(`GitHub bio is ${config.profile.bio.length} characters; maximum is 160.`);
  if (!/^https:\/\/github\.com\/[A-Za-z0-9-]+$/.test(config.profile.github)) errors.push('profile.github is invalid.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(config.profile.email)) errors.push('profile.email is invalid.');
  validateProjects(config.projects);

  const combined = `${JSON.stringify(config)}\n${readme}`;
  for (const placeholder of ['[USUARIO_GITHUB]', 'URL_DEL_REPOSITORIO', 'TODO:', 'CHANGEME']) {
    if (combined.includes(placeholder)) errors.push(`Unresolved placeholder: ${placeholder}`);
  }
  if ('location' in config.profile) errors.push('Public profile must not include a location field.');
  if (config.profile.displayName.trim().split(/\s+/).length > 1) errors.push('Public display name must remain a single short name.');
  if (/\b(?:\+?591[\s-]*)?\d{8}\b/.test(combined)) errors.push('A telephone number appears in public profile content.');

  const localImages = [...readme.matchAll(/(?:src|srcset)="(profile\/cards\/[^"]+)"/g)].map((match) => match[1]);
  if (localImages.length === 0) errors.push('README does not reference generated cards.');
  for (const image of new Set(localImages)) {
    if (!(await exists(path.join(ROOT, image)))) errors.push(`Missing local image: ${image}`);
  }

  const imageTags = [...readme.matchAll(/<img\b[^>]*>/g)].map((match) => match[0]);
  for (const tag of imageTags) {
    if (!/\balt="[^"]+"/.test(tag)) errors.push(`Image is missing meaningful alt text: ${tag.slice(0, 100)}`);
    if (/src="https?:\/\//.test(tag)) errors.push('Primary README images must be local, not third-party hosted.');
  }

  const cardFiles = (await readdir(path.join(HERE, 'cards'))).filter((name) => name.endsWith('.svg'));
  for (const cardFile of cardFiles) {
    const content = await readFile(path.join(HERE, 'cards', cardFile), 'utf8');
    if (!content.includes('<title id="title">')) errors.push(`${cardFile} has no SVG title.`);
    if (!content.includes('<desc id="desc">')) errors.push(`${cardFile} has no SVG description.`);
    if (!content.includes('role="img"')) errors.push(`${cardFile} has no image role.`);
    if (content.includes('<script')) errors.push(`${cardFile} contains a script.`);
  }

  if (metrics.username !== config.profile.username) errors.push('Metrics username does not match config.');
  if (metrics.featuredProjects !== config.projects.length) errors.push('Metrics project count is stale.');

  const workflow = await readFile(path.join(ROOT, '.github', 'workflows', 'update-profile.yml'), 'utf8');
  if (!workflow.includes('permissions:\n  contents: write')) errors.push('Workflow does not declare minimal publication permission.');
  if (!workflow.includes('concurrency:')) errors.push('Workflow has no concurrency control.');
  if (!workflow.includes('timeout-minutes:')) errors.push('Workflow has no timeout.');
  if (/ghp_[A-Za-z0-9]+|github_pat_[A-Za-z0-9_]+/.test(workflow)) errors.push('Workflow appears to contain a token.');

  if (process.argv.includes('--online')) await checkOnlineLinks(readme);

  for (const warning of warnings) console.warn(`WARN: ${warning}`);
  if (errors.length) {
    for (const error of errors) console.error(`ERROR: ${error}`);
    process.exitCode = 1;
    return;
  }
  console.log(`Profile checks passed: ${cardFiles.length} SVG cards, ${new Set(localImages).size} referenced images, ${config.projects.length} verified projects.`);
}

main().catch((error) => {
  console.error(error.stack || error.message);
  process.exitCode = 1;
});
