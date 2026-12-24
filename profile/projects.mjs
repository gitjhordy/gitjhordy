export function validateProjects(projects) {
  if (!Array.isArray(projects) || projects.length === 0) {
    throw new Error('At least one verified project is required.');
  }

  const required = ['repository', 'title', 'badge', 'summary', 'role', 'stack', 'stackText', 'evidence', 'url', 'actions', 'status'];
  const seen = new Set();

  for (const project of projects) {
    for (const field of required) {
      if (!project[field] || (Array.isArray(project[field]) && project[field].length === 0)) {
        throw new Error(`Project ${project.repository ?? '<unknown>'} is missing ${field}.`);
      }
    }
    if (project.verified !== true) {
      throw new Error(`Project ${project.repository} is not marked as verified.`);
    }
    if (seen.has(project.repository)) {
      throw new Error(`Duplicate project: ${project.repository}.`);
    }
    seen.add(project.repository);
  }

  return projects;
}

export function projectTotals(projects) {
  const verified = validateProjects(projects);
  return {
    projects: verified.length,
    automatedTests: verified.reduce((total, project) => total + (project.testCount || 0), 0),
  };
}
