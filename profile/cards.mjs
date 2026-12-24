import { card, chip, multiline, pixelMatrix, roundedRect, sectionHeading, svgDocument, text, wrapText, MONO } from './svg.mjs';

function paletteFor(config, theme) {
  const palette = config.theme[theme];
  if (!palette) throw new Error(`Unknown theme: ${theme}`);
  return palette;
}

function truncate(value, length) {
  const textValue = String(value || '').replace(/\s+/g, ' ').trim();
  return textValue.length > length ? `${textValue.slice(0, length - 1)}…` : textValue;
}

function projectIcon(project, palette) {
  const matrices = {
    'ticsys-actividades': [
      '0011111100',
      '0113333110',
      '1133333311',
      '1333333331',
      '1333332331',
      '1333322231',
      '1333222331',
      '0133333310',
      '0013333100',
      '0001111000',
    ],
    ecofuturo: [
      '1111111111',
      '1333333331',
      '1322222331',
      '1333332331',
      '1333322331',
      '1333223331',
      '1332233331',
      '1333333331',
      '1333333331',
      '1111111111',
    ],
  };
  return pixelMatrix(36, 36, matrices[project.repository] || matrices.ecofuturo, palette, { size: 7, gap: 1.5 });
}

export function renderHeader(config, theme) {
  const palette = paletteFor(config, theme);
  const profile = config.profile;
  const avatar = [
    '0000011111100000',
    '0001113331110000',
    '0011333333311000',
    '0113333333331100',
    '1133333333333110',
    '1133333333333110',
    '1133333332333110',
    '1133333322233110',
    '1133333222333110',
    '0113332223331100',
    '0113322233331100',
    '0013333333311000',
    '0001333333310000',
    '0000113331100000',
    '0000011311000000',
    '0000001100000000',
  ];
  const tagline = wrapText(profile.tagline, 58).slice(0, 2);
  const terminalRows = [
    ['$ profile --role', profile.role],
    ['$ strategy', 'plan → automate → execute'],
    ['$ feedback', 'evidence → inspect → improve'],
    ['$ status', profile.status],
  ];
  const terminal = terminalRows.map(([command, value], index) => {
    const y = 112 + index * 58;
    return `<g class="rise" style="--delay:${(index * 0.12).toFixed(2)}s">${text(904, y, command, { size: 14, fill: palette.cyan })}${text(904, y + 25, truncate(value, 35), { size: 14, fill: palette.text })}</g>`;
  }).join('\n');
  const body = `
    <rect x="1" y="1" width="1278" height="8" rx="4" fill="url(#accent)"/>
    <g class="pulse">${pixelMatrix(42, 45, avatar, palette, { size: 10, gap: 2 })}</g>
    ${text(285, 66, `QA PROFILE // ${profile.handle}`, { size: 16, fill: palette.cyan, letterSpacing: 1 })}
    ${text(285, 139, profile.displayName, { size: 58, fill: palette.text })}
    ${text(285, 183, profile.role, { size: 24, fill: palette.green })}
    ${multiline(285, 232, tagline, { size: 17, fill: palette.muted, lineHeight: 27 })}
    ${roundedRect(285, 300, 356, 40, { radius: 9, fill: palette.surfaceAlt, stroke: palette.border })}
    <circle cx="306" cy="320" r="6" fill="${palette.green}" class="pulse"/>
    ${text(323, 326, profile.status, { size: 14, fill: palette.text })}
    ${roundedRect(870, 50, 350, 300, { radius: 16, fill: palette.background, stroke: palette.border })}
    ${text(904, 83, 'qa-terminal', { size: 14, fill: palette.green })}
    ${terminal}
    <path class="draw" d="M285 373 H1218" fill="none" stroke="url(#accent)" stroke-width="4" stroke-linecap="round"/>
  `;
  return svgDocument({
    width: 1280,
    height: 420,
    palette,
    title: `${profile.displayName} (${profile.handle}) — ${profile.role}`,
    description: `${profile.displayName}, ${profile.handle}. ${profile.role}. ${profile.tagline}`,
    body,
  });
}

export function renderActivity(config, metrics, theme) {
  const palette = paletteFor(config, theme);
  const commits = (metrics.recentCommits || []).slice(0, 4);
  const rows = commits.map((commit, index) => {
    const y = 116 + index * 66;
    return `
      <g class="rise" style="--delay:${(index * 0.12).toFixed(2)}s">
        <rect x="42" y="${y - 14}" width="20" height="20" rx="4" fill="${index === 0 ? palette.cyan : palette.primary}"/>
        <rect x="48" y="${y - 8}" width="8" height="8" rx="1" fill="${palette.surface}"/>
        ${text(84, y + 2, commit.sha, { size: 16, fill: palette.cyan })}
        ${text(190, y + 2, `${commit.repository} / ${commit.branch || 'main'}`, { size: 16, fill: palette.text })}
        ${text(1238, y + 2, commit.date?.slice(0, 10) || '', { size: 14, fill: palette.muted, anchor: 'end' })}
        ${text(190, y + 29, truncate(commit.message, 92), { size: 15, fill: palette.muted })}
      </g>
    `;
  }).join('\n');
  const empty = commits.length === 0
    ? text(640, 205, 'Public commit activity will appear after the next verified update.', { size: 17, fill: palette.muted, anchor: 'middle' })
    : '';
  const lineEnd = commits.length ? 102 + (commits.length - 1) * 66 : 190;
  const body = `
    ${sectionHeading('Recent QA activity', '$ git log --verified', palette)}
    <path d="M52 102 V${lineEnd}" stroke="${palette.border}" stroke-width="4"/>
    ${rows}
    ${empty}
  `;
  return svgDocument({
    width: 1280,
    height: 390,
    palette,
    title: 'Recent public QA activity',
    description: commits.length ? commits.map((commit) => `${commit.sha} ${commit.repository}: ${commit.message}`).join('. ') : 'No recent public commits available.',
    body,
    phase: '1.2s',
  });
}

export function renderStack(config, theme) {
  const palette = paletteFor(config, theme);
  const groups = config.stack.map((group, index) => {
    const column = index % 3;
    const row = Math.floor(index / 3);
    const x = 38 + column * 414;
    const y = 86 + row * 119;
    const accent = [palette.cyan, palette.green, palette.primary][column];
    const lines = wrapText(group.items.join(' · '), 46).slice(0, 3);
    return `
      <g class="rise" style="--delay:${(index * 0.08).toFixed(2)}s">
        ${card(x, y, 382, 101, palette, { accent, radius: 14 })}
        ${text(x + 24, y + 31, group.group.toUpperCase(), { size: 13, fill: accent, letterSpacing: 0.8 })}
        ${multiline(x + 24, y + 60, lines, { size: 14, fill: palette.text, lineHeight: 20 })}
      </g>
    `;
  }).join('\n');
  const body = `
    ${sectionHeading('QA toolbox', '$ tools --grouped', palette)}
    ${groups}
  `;
  return svgDocument({
    width: 1280,
    height: 340,
    palette,
    title: 'QA automation toolbox',
    description: config.stack.map((group) => `${group.group}: ${group.items.join(', ')}`).join('. '),
    body,
    phase: '2.1s',
  });
}

function statPixels(x, y, value, palette, index) {
  const numeric = Math.max(0, Number(value) || 0);
  const levels = numeric === 0 ? 1 : Math.min(9, Math.max(2, Math.ceil(Math.log2(numeric + 1))));
  const colors = [palette.cyan, palette.green, palette.primary];
  const shapes = [];
  for (let row = 0; row < levels; row += 1) {
    for (let column = 0; column < 3; column += 1) {
      shapes.push(`<rect class="rise" style="--delay:${(row * 0.03 + column * 0.02).toFixed(2)}s" x="${x + column * 16}" y="${y - row * 16}" width="12" height="12" rx="2" fill="${colors[index % colors.length]}" opacity="${0.48 + row * 0.055}"/>`);
    }
  }
  return shapes.join('\n');
}

export function renderStats(config, metrics, theme) {
  const palette = paletteFor(config, theme);
  const values = [
    [metrics.contributions?.total ?? 0, 'Contrib.'],
    [metrics.publicRepositories ?? 0, 'Repos'],
    [metrics.featuredAutomatedTests ?? 0, 'Tests'],
    [metrics.featuredProjects ?? 0, 'Projects'],
    [metrics.stars ?? 0, 'Stars'],
  ];
  const rendered = values.map(([value, label], index) => {
    const x = 62 + index * 122;
    return `
      ${statPixels(x, 300, value, palette, index)}
      ${text(x + 17, 115, value, { size: 27, fill: palette.text, anchor: 'middle' })}
      ${text(x + 17, 360, label, { size: 15, fill: palette.muted, anchor: 'middle' })}
    `;
  }).join('\n');
  const body = `
    ${sectionHeading('GitHub stats', '$ public metrics', palette, { width: 630 })}
    ${rendered}
  `;
  return svgDocument({
    width: 630,
    height: 405,
    palette,
    title: 'Public GitHub statistics',
    description: `${metrics.contributions?.total ?? 0} contributions, ${metrics.publicRepositories ?? 0} repositories, ${metrics.featuredAutomatedTests ?? 0} highlighted tests, ${metrics.featuredProjects ?? 0} verified projects and ${metrics.stars ?? 0} stars.`,
    body,
    phase: '2.8s',
  });
}

export function renderCoverage(config, theme) {
  const palette = paletteFor(config, theme);
  const rows = config.focusAreas.map((item, index) => {
    const y = 103 + index * 48;
    const isPublic = item.status === 'PUBLIC';
    const color = isPublic ? palette.green : palette.cyan;
    return `
      <g class="rise" style="--delay:${(index * 0.07).toFixed(2)}s">
        <rect x="40" y="${y - 14}" width="12" height="12" rx="2" fill="${color}"/>
        ${text(68, y, item.area, { size: 15, fill: palette.text })}
        ${text(342, y, item.detail, { size: 13, fill: palette.muted })}
        ${roundedRect(520, y - 22, 82, 27, { radius: 7, fill: palette.surfaceAlt, stroke: color })}
        ${text(561, y - 4, item.status, { size: 10, fill: color, anchor: 'middle' })}
      </g>
    `;
  }).join('\n');
  const body = `
    ${sectionHeading('QA focus', '$ evidence map', palette, { width: 630 })}
    ${rows}
  `;
  return svgDocument({
    width: 630,
    height: 405,
    palette,
    title: 'QA focus and evidence map',
    description: config.focusAreas.map((item) => `${item.area}: ${item.detail}, ${item.status}`).join('. '),
    body,
    phase: '3.2s',
  });
}

export function renderStreak(config, metrics, theme) {
  const palette = paletteFor(config, theme);
  const days = (metrics.contributionCalendar || []).slice(-371);
  const cells = days.map((day, index) => {
    const column = Math.floor(index / 7);
    const row = index % 7;
    const x = 42 + column * 17;
    const y = 103 + row * 17;
    const fill = day.count === 0 ? palette.surfaceAlt : day.count === 1 ? palette.primary : day.count === 2 ? palette.cyan : palette.green;
    return `<rect x="${x}" y="${y}" width="13" height="13" rx="2.5" fill="${fill}" stroke="${day.count === 0 ? palette.border : fill}" opacity="${day.count === 0 ? 0.72 : 1}"/>`;
  }).join('\n');
  const summary = [
    ['Current', `${metrics.contributions?.currentStreak ?? 0}d`],
    ['Longest', `${metrics.contributions?.longestStreak ?? 0}d`],
    ['Active days', `${metrics.contributions?.activeDays ?? 0}`],
  ].map(([label, value], index) => {
    const y = 108 + index * 55;
    return `${text(1030, y, label, { size: 14, fill: palette.muted })}${text(1218, y, value, { size: 24, fill: index === 0 ? palette.green : palette.cyan, anchor: 'end' })}`;
  }).join('\n');
  const body = `
    ${sectionHeading('Contribution map', '$ last 12 months', palette)}
    ${cells}
    ${summary}
    ${text(42, 255, 'Less', { size: 12, fill: palette.muted })}
    <rect x="88" y="244" width="13" height="13" rx="2" fill="${palette.surfaceAlt}" stroke="${palette.border}"/>
    <rect x="108" y="244" width="13" height="13" rx="2" fill="${palette.primary}"/>
    <rect x="128" y="244" width="13" height="13" rx="2" fill="${palette.cyan}"/>
    <rect x="148" y="244" width="13" height="13" rx="2" fill="${palette.green}"/>
    ${text(170, 255, 'More', { size: 12, fill: palette.muted })}
  `;
  return svgDocument({
    width: 1280,
    height: 285,
    palette,
    title: 'GitHub contribution map and streaks',
    description: `${metrics.contributions?.total ?? 0} public contributions, current streak ${metrics.contributions?.currentStreak ?? 0} days, longest streak ${metrics.contributions?.longestStreak ?? 0} days.`,
    body,
  });
}

export function renderProjectsHeader(config, theme) {
  const palette = paletteFor(config, theme);
  const body = `
    ${pixelMatrix(38, 31, ['1111', '1001', '1221', '1111'], palette, { size: 7, gap: 2 })}
    ${text(93, 61, 'Selected QA work', { size: 28, fill: palette.text })}
    ${text(1240, 59, '$ open verified projects', { size: 16, fill: palette.muted, anchor: 'end' })}
  `;
  return svgDocument({
    width: 1280,
    height: 96,
    palette,
    title: 'Selected QA projects',
    description: `${config.projects.length} projects with public evidence.`,
    body,
  });
}

export function renderProject(project, theme, config) {
  const palette = paletteFor(config, theme);
  const summary = wrapText(project.summary, 58).slice(0, 3);
  const body = `
    <g class="pulse">${projectIcon(project, palette)}</g>
    ${text(137, 58, project.title, { size: 25, fill: palette.text })}
    ${roundedRect(137, 75, Math.min(300, project.badge.length * 8.5 + 28), 30, { radius: 7, fill: palette.surfaceAlt, stroke: palette.cyan })}
    ${text(151, 95, project.badge, { size: 11, fill: palette.cyan, letterSpacing: 0.6 })}
    ${multiline(38, 153, summary, { size: 15, fill: palette.muted, lineHeight: 23 })}
    ${text(38, 238, 'Role', { size: 13, fill: palette.green })}
    ${text(105, 238, project.role, { size: 14, fill: palette.text })}
    ${text(38, 273, 'Stack', { size: 13, fill: palette.green })}
    ${text(105, 273, truncate(project.stackText, 55), { size: 13, fill: palette.text })}
    ${text(38, 308, 'Status', { size: 13, fill: palette.green })}
    ${text(105, 308, truncate(project.status, 55), { size: 13, fill: palette.text })}
  `;
  return svgDocument({
    width: 630,
    height: 336,
    palette,
    title: `${project.title} — ${project.badge}`,
    description: `${project.summary} Role: ${project.role}. Stack: ${project.stackText}. Status: ${project.status}.`,
    body,
    phase: '1.8s',
  });
}

export function renderProjectAction(project, action, index, theme, config) {
  const palette = paletteFor(config, theme);
  const body = `
    <rect x="22" y="25" width="18" height="18" rx="3" fill="${index === 0 ? palette.cyan : palette.green}"/>
    ${text(56, 39, `${project.title} · ${action.label}`, { size: 13, fill: palette.text })}
    ${text(288, 40, action.url ? '→' : '—', { size: 20, fill: action.url ? palette.green : palette.muted, anchor: 'end' })}
  `;
  return svgDocument({
    width: 315,
    height: 68,
    palette,
    title: `${project.title} — ${action.label}`,
    description: action.url ? `Open ${action.label} for ${project.title}.` : `${action.label} is not available.`,
    body,
  });
}

export function renderCertifications(config, theme) {
  const palette = paletteFor(config, theme);
  const items = config.certifications.map((certificate, index) => {
    const column = index < 4 ? 0 : 1;
    const row = column === 0 ? index : index - 4;
    const x = column === 0 ? 44 : 660;
    const y = 105 + row * 49;
    return `
      <g class="rise" style="--delay:${(index * 0.07).toFixed(2)}s">
        <rect x="${x}" y="${y - 14}" width="14" height="14" rx="3" fill="${palette.green}"/>
        <path d="M${x + 3} ${y - 7} l3 3 6 -7" fill="none" stroke="${palette.surface}" stroke-width="2"/>
        ${text(x + 28, y, certificate, { size: 14, fill: palette.text })}
      </g>
    `;
  }).join('\n');
  const body = `
    ${sectionHeading('Certifications', '$ verified learning', palette)}
    ${items}
  `;
  return svgDocument({
    width: 1280,
    height: 300,
    palette,
    title: 'QA certifications and learning',
    description: config.certifications.join('. '),
    body,
    phase: '2.4s',
  });
}

export function renderLink(link, index, theme, config) {
  const palette = paletteFor(config, theme);
  const matrices = [
    ['0110', '1001', '1111', '1001'],
    ['0110', '1001', '1011', '0110'],
    ['1111', '1001', '1001', '1111'],
    ['1111', '1001', '1001', '1111'],
  ];
  const body = `
    ${pixelMatrix(24, 22, matrices[index] || matrices[0], palette, { size: 8, gap: 2 })}
    ${text(80, 39, link.name, { size: 16, fill: palette.text })}
    ${text(80, 64, link.label, { size: 12, fill: palette.muted })}
    ${text(280, 50, '→', { size: 20, fill: index % 2 ? palette.green : palette.cyan, anchor: 'end' })}
  `;
  return svgDocument({
    width: 300,
    height: 88,
    palette,
    title: link.name,
    description: `${link.name}: ${link.label}.`,
    body,
  });
}

export function renderFooter(config, theme) {
  const palette = paletteFor(config, theme);
  const body = `
    ${text(640, 43, '$ build · test · evidence · improve', { size: 16, fill: palette.cyan, anchor: 'middle' })}
    ${text(640, 80, 'Quality is a delivery habit.', { size: 22, fill: palette.text, anchor: 'middle' })}
    <path class="draw" d="M410 105 H870" fill="none" stroke="url(#accent)" stroke-width="4" stroke-linecap="round"/>
  `;
  return svgDocument({
    width: 1280,
    height: 128,
    palette,
    title: 'Quality is a delivery habit',
    description: 'Build, test, evidence and improve.',
    body,
  });
}

export function renderAllCards(config, metrics) {
  const cards = new Map();
  for (const theme of ['light', 'dark']) {
    cards.set(`header-${theme}.svg`, renderHeader(config, theme));
    cards.set(`activity-${theme}.svg`, renderActivity(config, metrics, theme));
    cards.set(`stack-${theme}.svg`, renderStack(config, theme));
    cards.set(`stats-${theme}.svg`, renderStats(config, metrics, theme));
    cards.set(`coverage-${theme}.svg`, renderCoverage(config, theme));
    cards.set(`streak-${theme}.svg`, renderStreak(config, metrics, theme));
    cards.set(`projects-header-${theme}.svg`, renderProjectsHeader(config, theme));
    cards.set(`certifications-${theme}.svg`, renderCertifications(config, theme));
    cards.set(`footer-${theme}.svg`, renderFooter(config, theme));
    for (const project of config.projects) {
      cards.set(`project-${project.repository}-${theme}.svg`, renderProject(project, theme, config));
      project.actions.forEach((action, index) => {
        cards.set(`project-${project.repository}-action-${index + 1}-${theme}.svg`, renderProjectAction(project, action, index, theme, config));
      });
    }
    config.links.forEach((link, index) => {
      cards.set(`link-${index + 1}-${theme}.svg`, renderLink(link, index, theme, config));
    });
  }
  return cards;
}
