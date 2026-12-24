import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { projectTotals } from './projects.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const CONFIG_PATH = path.join(HERE, 'config.json');
const OUTPUT_PATH = path.join(HERE, 'data', 'metrics.json');

async function readJson(file) {
  return JSON.parse(await readFile(file, 'utf8'));
}

function requestHeaders(token, accept = 'application/vnd.github+json') {
  return {
    Accept: accept,
    'User-Agent': 'gitjhordy-qa-profile',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function fetchJson(url, token) {
  const response = await fetch(url, { headers: requestHeaders(token) });
  if (!response.ok) {
    throw new Error(`GitHub request failed (${response.status}): ${url}`);
  }
  return response.json();
}

export function parseContributionCalendar(html) {
  const days = [];
  const pattern = /<td[^>]*data-date="([^"]+)"[^>]*><\/td>\s*<tool-tip[^>]*>([^<]*)<\/tool-tip>/gims;
  for (const match of html.matchAll(pattern)) {
    const date = match[1];
    const label = match[2].replace(/\s+/g, ' ').trim();
    const countMatch = label.match(/([\d,]+) contributions?/i);
    const count = countMatch ? Number(countMatch[1].replaceAll(',', '')) : 0;
    days.push({ date, count });
  }
  return days.sort((a, b) => a.date.localeCompare(b.date));
}

function previousDate(date) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() - 1);
  return value.toISOString().slice(0, 10);
}

function dayDistance(from, to) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
}

export function calculateStreaks(days, today = new Date().toISOString().slice(0, 10)) {
  const normalized = [...new Map(days.map((day) => [day.date, Number(day.count) || 0])).entries()]
    .map(([date, count]) => ({ date, count }))
    .filter((day) => day.date <= today)
    .sort((a, b) => a.date.localeCompare(b.date));

  let longest = 0;
  let running = 0;
  let previousActiveDate = null;
  for (const day of normalized) {
    if (day.count > 0) {
      running = previousActiveDate && dayDistance(previousActiveDate, day.date) === 1 ? running + 1 : 1;
      longest = Math.max(longest, running);
      previousActiveDate = day.date;
    } else {
      running = 0;
      previousActiveDate = null;
    }
  }

  const counts = new Map(normalized.map((day) => [day.date, day.count]));
  let cursor = counts.has(today) ? today : normalized.at(-1)?.date;
  let current = 0;
  if (cursor) {
    if ((counts.get(cursor) || 0) === 0) {
      const yesterday = previousDate(cursor);
      cursor = (counts.get(yesterday) || 0) > 0 ? yesterday : null;
    }
    while (cursor && (counts.get(cursor) || 0) > 0) {
      current += 1;
      cursor = previousDate(cursor);
    }
  }

  return { current, longest };
}

export function summarizeMetrics({ user, repositories, contributionDays, projects, recentCommits = [] }) {
  const owned = repositories.filter((repo) => !repo.fork);
  const totals = projectTotals(projects);
  const featuredNames = new Set(projects.map((project) => project.repository));
  const contributionTotal = contributionDays.reduce((sum, day) => sum + day.count, 0);
  const streaks = calculateStreaks(contributionDays);
  const recentRepositories = owned
    .filter((repo) => featuredNames.has(repo.name) && (repo.size ?? 1) > 0)
    .sort((a, b) => String(b.pushed_at).localeCompare(String(a.pushed_at)))
    .slice(0, 3)
    .map((repo) => ({
      name: repo.name,
      url: repo.html_url,
      pushedAt: repo.pushed_at,
    }));

  return {
    username: user.login,
    publicRepositories: user.public_repos,
    ownedRepositories: owned.length,
    followers: user.followers,
    stars: owned.reduce((sum, repo) => sum + repo.stargazers_count, 0),
    memberSince: user.created_at.slice(0, 10),
    featuredProjects: totals.projects,
    featuredAutomatedTests: totals.automatedTests,
    contributions: {
      available: contributionDays.length > 0,
      total: contributionTotal,
      activeDays: contributionDays.filter((day) => day.count > 0).length,
      currentStreak: streaks.current,
      longestStreak: streaks.longest,
      periodStart: contributionDays.at(0)?.date ?? null,
      periodEnd: contributionDays.at(-1)?.date ?? null,
    },
    recentRepositories,
    recentCommits,
    contributionCalendar: contributionDays.slice(-371),
  };
}

async function fetchRecentCommits(username, projects, repositories, token) {
  const branches = new Map(repositories.map((repo) => [repo.name, repo.default_branch || 'main']));
  const responses = await Promise.allSettled(projects.map(async (project) => {
    const commits = await fetchJson(
      `https://api.github.com/repos/${username}/${project.repository}/commits?per_page=4`,
      token,
    );
    return commits.map((commit) => ({
      sha: commit.sha.slice(0, 7),
      repository: project.repository,
      branch: branches.get(project.repository) || 'main',
      message: String(commit.commit?.message || '').split('\n')[0],
      date: commit.commit?.author?.date || commit.commit?.committer?.date || null,
      url: commit.html_url,
    }));
  }));

  return responses
    .filter((result) => result.status === 'fulfilled')
    .flatMap((result) => result.value)
    .filter((commit) => commit.date)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 4);
}

export async function fetchMetrics(config, options = {}) {
  const token = options.token ?? process.env.GITHUB_TOKEN ?? '';
  const username = config.profile.username;
  const [user, repositories, contributionResponse] = await Promise.all([
    fetchJson(`https://api.github.com/users/${username}`, token),
    fetchJson(`https://api.github.com/users/${username}/repos?per_page=100&sort=pushed`, token),
    fetch(`https://github.com/users/${username}/contributions`, {
      headers: requestHeaders(token, 'text/html'),
    }),
  ]);

  if (!contributionResponse.ok) {
    throw new Error(`Contribution calendar request failed (${contributionResponse.status}).`);
  }
  const contributionDays = parseContributionCalendar(await contributionResponse.text());
  const recentCommits = await fetchRecentCommits(username, config.projects, repositories, token);
  return summarizeMetrics({
    user,
    repositories,
    contributionDays,
    projects: config.projects,
    recentCommits,
  });
}

async function writeIfChanged(file, value) {
  let previous = null;
  try {
    previous = await readJson(file);
  } catch {
    // First generation.
  }
  const previousComparable = previous ? { ...previous, updatedAt: undefined } : null;
  if (previousComparable && JSON.stringify(previousComparable) === JSON.stringify(value)) {
    console.log('Public metrics did not change.');
    return false;
  }
  await mkdir(path.dirname(file), { recursive: true });
  const next = { ...value, updatedAt: new Date().toISOString() };
  await writeFile(file, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
  console.log(`Updated ${path.relative(ROOT, file)}`);
  return true;
}

export async function resolveMetrics(fetcher, fallbackReader) {
  try {
    return { metrics: await fetcher(), source: 'live', warning: null };
  } catch (liveError) {
    try {
      const fallback = await fallbackReader();
      if (!fallback) throw new Error('Cached metrics are empty.');
      return { metrics: fallback, source: 'cache', warning: liveError.message };
    } catch {
      throw liveError;
    }
  }
}

async function main() {
  const config = await readJson(CONFIG_PATH);
  const result = await resolveMetrics(
    () => fetchMetrics(config),
    () => readJson(OUTPUT_PATH),
  );
  if (result.source === 'cache') {
    console.warn(`Live metrics unavailable; keeping the last verified snapshot. ${result.warning}`);
  }
  if (process.argv.includes('--write')) {
    if (result.source === 'live') await writeIfChanged(OUTPUT_PATH, result.metrics);
  } else {
    console.log(JSON.stringify(result.metrics, null, 2));
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch((error) => {
    console.error(error.stack || error.message);
    if (error.cause) console.error('Cause:', error.cause);
    process.exitCode = 1;
  });
}
