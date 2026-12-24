import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { calculateStreaks, parseContributionCalendar, resolveMetrics, summarizeMetrics } from './metrics.mjs';
import { projectTotals } from './projects.mjs';
import { renderHeader } from './cards.mjs';
import { escapeXml, wrapText } from './svg.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(await readFile(path.join(HERE, 'config.json'), 'utf8'));

test('escapeXml protects generated SVG text', () => {
  assert.equal(escapeXml('<QA & "tests">'), '&lt;QA &amp; &quot;tests&quot;&gt;');
});

test('wrapText keeps all words and respects practical line lengths', () => {
  const source = 'automatización web móvil APIs rendimiento seguridad datos';
  const lines = wrapText(source, 20);
  assert.equal(lines.join(' '), source);
  assert.ok(lines.length >= 3);
});

test('parseContributionCalendar reads active and inactive days', () => {
  const html = `
    <td data-date="2026-01-01" id="a"></td><tool-tip for="a">No contributions on January 1st.</tool-tip>
    <td data-date="2026-01-02" id="b"></td><tool-tip for="b">2 contributions on January 2nd.</tool-tip>`;
  assert.deepEqual(parseContributionCalendar(html), [
    { date: '2026-01-01', count: 0 },
    { date: '2026-01-02', count: 2 },
  ]);
});

test('resolveMetrics keeps the last verified snapshot when GitHub is unavailable', async () => {
  const snapshot = { publicRepositories: 15, contributions: { total: 11 } };
  const result = await resolveMetrics(
    async () => { throw new Error('temporary network failure'); },
    async () => snapshot,
  );
  assert.equal(result.source, 'cache');
  assert.equal(result.warning, 'temporary network failure');
  assert.deepEqual(result.metrics, snapshot);
});

test('calculateStreaks returns current and longest consecutive active days', () => {
  const days = [
    { date: '2026-01-01', count: 1 },
    { date: '2026-01-02', count: 2 },
    { date: '2026-01-03', count: 0 },
    { date: '2026-01-04', count: 1 },
    { date: '2026-01-05', count: 1 },
    { date: '2026-01-06', count: 3 },
  ];
  assert.deepEqual(calculateStreaks(days, '2026-01-06'), { current: 3, longest: 3 });
});

test('projectTotals only counts verified portfolio evidence', () => {
  assert.deepEqual(projectTotals(config.projects), { projects: 2, automatedTests: 44 });
});

test('summarizeMetrics excludes forks from owned repository totals', () => {
  const metrics = summarizeMetrics({
    user: { login: 'gitjhordy', public_repos: 3, followers: 0, created_at: '2019-05-29T00:00:00Z' },
    repositories: [
      { name: 'one', fork: false, pushed_at: '2026-01-02', html_url: 'https://example.test/one', stargazers_count: 2 },
      { name: 'fork', fork: true, pushed_at: '2026-01-03', html_url: 'https://example.test/fork', stargazers_count: 9 },
      { name: 'gitjhordy', fork: false, pushed_at: '2026-01-04', html_url: 'https://example.test/profile', stargazers_count: 0 },
    ],
    contributionDays: [{ date: '2026-01-02', count: 2 }],
    projects: [{ ...config.projects[0], repository: 'one' }, config.projects[1]],
  });
  assert.equal(metrics.ownedRepositories, 2);
  assert.equal(metrics.stars, 2);
  assert.equal(metrics.featuredAutomatedTests, 44);
  assert.deepEqual(metrics.recentRepositories.map((repo) => repo.name), ['one']);
});

test('header card is accessible and self-contained', () => {
  const svg = renderHeader(config, 'dark');
  assert.match(svg, /<title id="title">/);
  assert.match(svg, /<desc id="desc">/);
  assert.match(svg, /role="img"/);
  assert.match(svg, /@gitjhordy/);
  assert.doesNotMatch(svg, /Mamani|La Paz/);
  assert.doesNotMatch(svg, /<script|(?:href|src)=["']https?:\/\//);
});
