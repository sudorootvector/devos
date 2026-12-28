import fs from 'fs';
import path from 'path';
import { GitStatus, Project, ProjectBackup, ProjectInspection } from '../../shared/types';
import { execute, queryAll, queryOne } from '../store/database';
import { getSettings } from './settings';
import { logActivity } from './activity';
import { copyDirRecursive, nowIso, runExec, safeResolveInside, sanitizeFolderName, uid } from './utils';

interface ProjectRow {
  id: string;
  name: string;
  description: string;
  path: string;
  language: string;
  framework: string;
  package_manager: string;
  template: string;
  archived: number;
  notes: string;
  docs_summary: string;
  tags_json: string;
  last_opened_at: string;
  created_at: string;
  updated_at: string;
  run_command: string;
  test_command: string;
  build_command: string;
  dev_port: number | null;
  is_sample: number;
}

function mapProject(r: ProjectRow): Project {
  let tags: string[] = [];
  try { tags = JSON.parse(r.tags_json || '[]'); } catch { tags = []; }
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    path: r.path,
    language: r.language,
    framework: r.framework,
    packageManager: r.package_manager,
    template: r.template,
    archived: r.archived === 1,
    notes: r.notes,
    docsSummary: r.docs_summary,
    tags,
    lastOpenedAt: r.last_opened_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    runCommand: r.run_command,
    testCommand: r.test_command,
    buildCommand: r.build_command,
    devPort: r.dev_port,
    isSample: r.is_sample === 1,
  };
}

export function listProjects(includeArchived = true): Project[] {
  const rows = includeArchived
    ? queryAll<ProjectRow>('SELECT * FROM projects ORDER BY archived ASC, last_opened_at DESC')
    : queryAll<ProjectRow>('SELECT * FROM projects WHERE archived = 0 ORDER BY last_opened_at DESC');
  return rows.map(mapProject);
}

export function getProject(id: string): Project | null {
  const row = queryOne<ProjectRow>('SELECT * FROM projects WHERE id = ?', [id]);
  return row ? mapProject(row) : null;
}

function writeTemplateFiles(template: string, projectDir: string, projectName: string): {
  language: string;
  framework: string;
  packageManager: string;
  runCommand: string;
  testCommand: string;
  buildCommand: string;
  devPort: number | null;
} {
  fs.mkdirSync(projectDir, { recursive: true });

  if (template === 'node-api') {
    fs.writeFileSync(
      path.join(projectDir, 'package.json'),
      JSON.stringify({
        name: sanitizeFolderName(projectName).toLowerCase(),
        version: '1.0.0',
        type: 'module',
        scripts: {
          start: 'node index.js',
          test: 'node --test',
        },
      }, null, 2)
    );
    fs.writeFileSync(
      path.join(projectDir, 'index.js'),
      `import http from 'node:http';

const PORT = Number(process.env.PORT || 3457);

export function createAppServer() {
  return http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/health') {
      res.writeHead(200);
      res.end(JSON.stringify({ status: 'ok', app: ${JSON.stringify(projectName)}, time: new Date().toISOString() }));
      return;
    }
    res.writeHead(200);
    res.end(JSON.stringify({
      message: 'Welcome to ${projectName.replace(/'/g, '')}!',
      tip: 'Try visiting /health to check server status.',
    }));
  });
}

if (process.argv[1] && process.argv[1].endsWith('index.js')) {
  const server = createAppServer();
  server.listen(PORT, '127.0.0.1', () => {
    console.log(\`API running at http://localhost:\${PORT}\`);
  });
}
`
    );
    fs.writeFileSync(
      path.join(projectDir, 'index.test.js'),
      `import test from 'node:test';
import assert from 'node:assert/strict';

test('basic sanity check', () => {
  assert.equal(2 + 2, 4);
});
`
    );
    fs.writeFileSync(path.join(projectDir, 'README.md'), `# ${projectName}\n\nA Node.js HTTP API created with DevOS.\n\n## Run\n\`node index.js\`\n\n## Test\n\`node --test\`\n`);
    return {
      language: 'JavaScript',
      framework: 'Node.js',
      packageManager: 'npm',
      runCommand: 'node index.js',
      testCommand: 'node --test',
      buildCommand: 'node --check index.js',
      devPort: 3457,
    };
  }

  if (template === 'python-script') {
    fs.mkdirSync(path.join(projectDir, 'tests'), { recursive: true });
    fs.writeFileSync(
      path.join(projectDir, 'main.py'),
      `def greet(name: str) -> str:
    return f"Hello from {name} — built with DevOS!"

if __name__ == "__main__":
    print(greet("${projectName.replace(/"/g, '')}"))
`
    );
    fs.writeFileSync(
      path.join(projectDir, 'tests', 'test_main.py'),
      `import unittest
from main import greet

class TestMain(unittest.TestCase):
    def test_greet(self):
        self.assertIn("DevOS", greet("Demo"))

if __name__ == "__main__":
    unittest.main()
`
    );
    fs.writeFileSync(path.join(projectDir, 'README.md'), `# ${projectName}\n\nA Python starter app created with DevOS.\n\n## Run\n\`python main.py\`\n\n## Test\n\`python -m unittest discover -s tests\`\n`);
    return {
      language: 'Python',
      framework: 'Python 3',
      packageManager: 'pip',
      runCommand: 'python main.py',
      testCommand: 'python -m unittest discover -s tests',
      buildCommand: 'python -m py_compile main.py',
      devPort: null,
    };
  }

  if (template === 'react-vite-ts') {
    fs.mkdirSync(path.join(projectDir, 'src'), { recursive: true });
    fs.writeFileSync(
      path.join(projectDir, 'package.json'),
      JSON.stringify({
        name: sanitizeFolderName(projectName).toLowerCase(),
        version: '0.1.0',
        private: true,
        type: 'module',
        scripts: {
          dev: 'vite',
          build: 'vite build',
          test: 'node --test',
        },
        dependencies: {
          react: '^18.3.1',
          'react-dom': '^18.3.1',
        },
        devDependencies: {
          typescript: '^5.6.3',
          vite: '^5.4.11',
        },
      }, null, 2)
    );
    fs.writeFileSync(
      path.join(projectDir, 'src', 'App.tsx'),
      `import React from 'react';\n\nexport function App() {\n  return (\n    <main style={{ fontFamily: 'system-ui', padding: 32 }}>\n      <h1>${projectName}</h1>\n      <p>Your React + TypeScript project is ready. Run <code>npm install</code> then <code>npm run dev</code>.</p>\n    </main>\n  );\n}\n`
    );
    fs.writeFileSync(path.join(projectDir, 'README.md'), `# ${projectName}\n\nReact + TypeScript template created with DevOS.\nRun \`npm install\` before starting the dev server.\n`);
    return {
      language: 'TypeScript',
      framework: 'React',
      packageManager: 'npm',
      runCommand: 'npm run dev',
      testCommand: 'npm test',
      buildCommand: 'npm run build',
      devPort: 5173,
    };
  }

  // Default: html-starter (zero dependencies, runs immediately with Node built-in HTTP!)
  fs.writeFileSync(
    path.join(projectDir, 'index.html'),
    `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${projectName}</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <main class="card">
    <span class="badge">Built with DevOS</span>
    <h1>${projectName}</h1>
    <p>You just opened and ran a real web project in under five minutes.</p>
    <div class="counter-row">
      <button id="incBtn" type="button">Clicked <span id="count">0</span> times</button>
      <button id="resetBtn" type="button" class="secondary">Reset</button>
    </div>
    <p class="hint">Edit <code>index.html</code>, <code>styles.css</code>, or <code>app.js</code> in Code Studio and refresh to see changes.</p>
  </main>
  <script src="app.js"></script>
</body>
</html>
`
  );
  fs.writeFileSync(
    path.join(projectDir, 'styles.css'),
    `body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: #0d1117;
  color: #e6edf3;
  font-family: system-ui, -apple-system, Segoe UI, sans-serif;
}
.card {
  max-width: 480px;
  padding: 36px;
  border-radius: 16px;
  background: #161b22;
  border: 1px solid #30363d;
  box-shadow: 0 20px 60px rgba(0,0,0,0.45);
}
.badge {
  display: inline-block;
  font-size: 12px;
  font-weight: 600;
  color: #7ee787;
  background: rgba(46,160,67,0.15);
  border: 1px solid rgba(46,160,67,0.35);
  padding: 4px 10px;
  border-radius: 999px;
}
h1 { margin: 16px 0 8px; font-size: 28px; }
p { color: #9ca3af; line-height: 1.5; }
.counter-row { display: flex; gap: 10px; margin: 24px 0; }
button {
  background: #2563eb;
  color: white;
  border: none;
  border-radius: 8px;
  padding: 10px 16px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
button.secondary { background: #30363d; }
button:hover { opacity: 0.92; }
.hint { font-size: 13px; }
code { color: #79c0ff; }
`
  );
  fs.writeFileSync(
    path.join(projectDir, 'app.js'),
    `let count = 0;
const countEl = document.getElementById('count');
document.getElementById('incBtn')?.addEventListener('click', () => {
  count += 1;
  if (countEl) countEl.textContent = String(count);
});
document.getElementById('resetBtn')?.addEventListener('click', () => {
  count = 0;
  if (countEl) countEl.textContent = '0';
});
`
  );
  fs.writeFileSync(
    path.join(projectDir, 'server.js'),
    `const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT || 3456);
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  const fileName = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const fullPath = path.resolve(__dirname, fileName);
  if (!fullPath.startsWith(__dirname) || !fs.existsSync(fullPath)) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const ext = path.extname(fullPath);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'text/plain; charset=utf-8' });
  fs.createReadStream(fullPath).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(\`DevOS sample server running at http://localhost:\${PORT}\`);
});
`
  );
  fs.writeFileSync(
    path.join(projectDir, 'app.test.js'),
    `const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('index.html exists and has title', () => {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  assert.ok(html.includes('<title>'));
});
`
  );
  fs.writeFileSync(
    path.join(projectDir, 'README.md'),
    `# ${projectName}\n\nYour starter web project in DevOS.\n\n## Quick Start\n- Click **Run Project** in Code Studio to start the local server on port 3456.\n- Click **Run Tests** in Testing Lab to execute \`node --test\`.\n- Edit \`index.html\`, \`styles.css\`, or \`app.js\` in VS Code or the built-in viewer.\n`
  );

  return {
    language: 'JavaScript',
    framework: 'Vanilla Web',
    packageManager: 'npm',
    runCommand: 'node server.js',
    testCommand: 'node --test',
    buildCommand: 'node --check server.js',
    devPort: 3456,
  };
}

export function createProject(input: {
  name: string;
  description?: string;
  parentDir?: string;
  template?: string;
  isSample?: boolean;
}): Project {
  const settings = getSettings();
  const baseDir = input.parentDir?.trim() || settings.defaultProjectsDir;
  fs.mkdirSync(baseDir, { recursive: true });

  const slug = sanitizeFolderName(input.name);
  let targetDir = path.join(baseDir, slug);
  let counter = 2;
  while (fs.existsSync(targetDir) && fs.readdirSync(targetDir).length > 0) {
    targetDir = path.join(baseDir, `${slug}-${counter}`);
    counter += 1;
  }

  const template = input.template || 'html-starter';
  const meta = writeTemplateFiles(template, targetDir, input.name);
  const now = nowIso();
  const project: Project = {
    id: uid('proj'),
    name: input.name.trim(),
    description: input.description?.trim() || `${meta.framework} project`,
    path: targetDir,
    language: meta.language,
    framework: meta.framework,
    packageManager: meta.packageManager,
    template,
    archived: false,
    notes: '',
    docsSummary: `Created from ${template} template.`,
    tags: input.isSample ? ['sample', 'beginner'] : [],
    lastOpenedAt: now,
    createdAt: now,
    updatedAt: now,
    runCommand: meta.runCommand,
    testCommand: meta.testCommand,
    buildCommand: meta.buildCommand,
    devPort: meta.devPort,
    isSample: !!input.isSample,
  };

  execute(
    `INSERT INTO projects (
      id, name, description, path, language, framework, package_manager, template,
      archived, notes, docs_summary, tags_json, last_opened_at, created_at, updated_at,
      run_command, test_command, build_command, dev_port, is_sample
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      project.id, project.name, project.description, project.path, project.language,
      project.framework, project.packageManager, project.template, project.notes,
      project.docsSummary, JSON.stringify(project.tags), project.lastOpenedAt,
      project.createdAt, project.updatedAt, project.runCommand, project.testCommand,
      project.buildCommand, project.devPort, project.isSample ? 1 : 0,
    ]
  );

  logActivity('project', 'success', `Created project "${project.name}"`, `Path: ${project.path}`, project.id);
  return project;
}

export function ensureSampleProject(): void {
  const existing = listProjects(true);
  if (existing.length > 0) return;
  try {
    createProject({
      name: 'Welcome Sample App',
      description: 'Interactive beginner starter website — safe to experiment with!',
      template: 'html-starter',
      isSample: true,
    });
  } catch {
    // Non-fatal
  }
}

export async function importProject(folderPath: string, name?: string): Promise<Project> {
  const resolved = path.resolve(folderPath);
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
    throw new Error('Selected path is not an existing folder.');
  }
  const existing = queryOne<ProjectRow>('SELECT * FROM projects WHERE path = ?', [resolved]);
  if (existing) {
    const now = nowIso();
    execute('UPDATE projects SET last_opened_at = ?, archived = 0 WHERE id = ?', [now, existing.id]);
    return { ...mapProject(existing), lastOpenedAt: now, archived: false };
  }

  const inspection = await inspectProjectDir(resolved);
  const now = nowIso();
  const project: Project = {
    id: uid('proj'),
    name: name?.trim() || path.basename(resolved),
    description: inspection.readmeExcerpt || `Imported ${inspection.language} project`,
    path: resolved,
    language: inspection.language,
    framework: inspection.framework,
    packageManager: inspection.packageManager,
    template: 'imported',
    archived: false,
    notes: '',
    docsSummary: inspection.readmeExcerpt,
    tags: ['imported'],
    lastOpenedAt: now,
    createdAt: now,
    updatedAt: now,
    runCommand: inspection.suggestedRunCommand,
    testCommand: inspection.suggestedTestCommand,
    buildCommand: inspection.suggestedBuildCommand,
    devPort: null,
  };

  execute(
    `INSERT INTO projects (
      id, name, description, path, language, framework, package_manager, template,
      archived, notes, docs_summary, tags_json, last_opened_at, created_at, updated_at,
      run_command, test_command, build_command, dev_port, is_sample
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    [
      project.id, project.name, project.description, project.path, project.language,
      project.framework, project.packageManager, project.template, project.notes,
      project.docsSummary, JSON.stringify(project.tags), project.lastOpenedAt,
      project.createdAt, project.updatedAt, project.runCommand, project.testCommand,
      project.buildCommand, project.devPort,
    ]
  );

  logActivity('project', 'info', `Imported project "${project.name}"`, `Detected ${project.language} / ${project.framework}`, project.id);
  return project;
}

export function updateProject(id: string, patch: Partial<Project>): Project {
  const existing = getProject(id);
  if (!existing) throw new Error('Project not found.');
  const next: Project = {
    ...existing,
    ...patch,
    updatedAt: nowIso(),
  };
  execute(
    `UPDATE projects SET
      name = ?, description = ?, archived = ?, notes = ?, docs_summary = ?,
      tags_json = ?, last_opened_at = ?, updated_at = ?, run_command = ?,
      test_command = ?, build_command = ?, dev_port = ?
     WHERE id = ?`,
    [
      next.name, next.description, next.archived ? 1 : 0, next.notes, next.docsSummary,
      JSON.stringify(next.tags), next.lastOpenedAt, next.updatedAt, next.runCommand,
      next.testCommand, next.buildCommand, next.devPort, id,
    ]
  );
  return next;
}

export function duplicateProject(id: string): Project {
  const source = getProject(id);
  if (!source) throw new Error('Project not found.');
  const copyName = `${source.name} Copy`;
  const parentDir = path.dirname(source.path);
  let targetDir = path.join(parentDir, sanitizeFolderName(copyName));
  let counter = 2;
  while (fs.existsSync(targetDir)) {
    targetDir = path.join(parentDir, `${sanitizeFolderName(copyName)}-${counter}`);
    counter += 1;
  }
  copyDirRecursive(source.path, targetDir);
  const now = nowIso();
  const cloned: Project = {
    ...source,
    id: uid('proj'),
    name: copyName,
    path: targetDir,
    archived: false,
    isSample: false,
    createdAt: now,
    updatedAt: now,
    lastOpenedAt: now,
  };
  execute(
    `INSERT INTO projects (
      id, name, description, path, language, framework, package_manager, template,
      archived, notes, docs_summary, tags_json, last_opened_at, created_at, updated_at,
      run_command, test_command, build_command, dev_port, is_sample
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    [
      cloned.id, cloned.name, cloned.description, cloned.path, cloned.language,
      cloned.framework, cloned.packageManager, cloned.template, cloned.notes,
      cloned.docsSummary, JSON.stringify(cloned.tags), cloned.lastOpenedAt,
      cloned.createdAt, cloned.updatedAt, cloned.runCommand, cloned.testCommand,
      cloned.buildCommand, cloned.devPort,
    ]
  );
  logActivity('project', 'info', `Duplicated project "${source.name}"`, `Created copy at ${targetDir}`, cloned.id);
  return cloned;
}

export function removeProject(id: string): void {
  const proj = getProject(id);
  execute('DELETE FROM projects WHERE id = ?', [id]);
  if (proj) {
    logActivity('project', 'warning', `Removed project "${proj.name}" from DevOS`, 'Files on disk were preserved.', null);
  }
}

export async function getGitStatus(dir: string): Promise<GitStatus> {
  const empty: GitStatus = {
    isRepo: false,
    branch: '',
    ahead: 0,
    behind: 0,
    dirty: false,
    modified: [],
    untracked: [],
    lastCommit: '',
    remoteUrl: '',
  };
  if (!fs.existsSync(dir)) return empty;

  const check = await runExec('git', ['rev-parse', '--is-inside-work-tree'], { cwd: dir, timeoutMs: 4000 });
  if (check.exitCode !== 0 || check.stdout.trim() !== 'true') return empty;

  const [branchRes, statusRes, logRes, remoteRes] = await Promise.all([
    runExec('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: dir, timeoutMs: 4000 }),
    runExec('git', ['status', '--porcelain'], { cwd: dir, timeoutMs: 4000 }),
    runExec('git', ['log', '-1', '--pretty=%h %s'], { cwd: dir, timeoutMs: 4000 }),
    runExec('git', ['remote', 'get-url', 'origin'], { cwd: dir, timeoutMs: 4000 }),
  ]);

  const modified: string[] = [];
  const untracked: string[] = [];
  for (const line of statusRes.stdout.split(/\r?\n/)) {
    if (!line.trim()) continue;
    if (line.startsWith('??')) untracked.push(line.slice(3).trim());
    else modified.push(line.slice(3).trim());
  }

  return {
    isRepo: true,
    branch: branchRes.stdout.trim() || 'HEAD',
    ahead: 0,
    behind: 0,
    dirty: modified.length > 0 || untracked.length > 0,
    modified,
    untracked,
    lastCommit: logRes.stdout.trim(),
    remoteUrl: remoteRes.exitCode === 0 ? remoteRes.stdout.trim() : '',
  };
}

export async function inspectProjectDir(dir: string): Promise<ProjectInspection> {
  if (!fs.existsSync(dir)) {
    return {
      exists: false,
      language: 'Unknown',
      framework: 'None',
      packageManager: 'None',
      dependencies: [],
      scripts: {},
      git: await getGitStatus(dir),
      fileCount: 0,
      recentFiles: [],
      hasEnvFile: false,
      readmeExcerpt: '',
      suggestedRunCommand: '',
      suggestedTestCommand: '',
      suggestedBuildCommand: '',
    };
  }

  const entries = fs.readdirSync(dir);
  const hasFile = (name: string) => entries.includes(name);
  let language = 'Unknown';
  let framework = 'None';
  let packageManager = 'None';
  let suggestedRunCommand = '';
  let suggestedTestCommand = '';
  let suggestedBuildCommand = '';
  const dependencies: ProjectInspection['dependencies'] = [];
  let scripts: Record<string, string> = {};

  if (hasFile('package.json')) {
    language = hasFile('tsconfig.json') ? 'TypeScript' : 'JavaScript';
    framework = 'Node.js';
    packageManager = hasFile('pnpm-lock.yaml') ? 'pnpm' : hasFile('yarn.lock') ? 'yarn' : 'npm';
    try {
      const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
      scripts = pkg.scripts || {};
      const deps = pkg.dependencies || {};
      const devDeps = pkg.devDependencies || {};
      for (const [n, v] of Object.entries(deps)) dependencies.push({ name: n, version: String(v), kind: 'prod' });
      for (const [n, v] of Object.entries(devDeps)) dependencies.push({ name: n, version: String(v), kind: 'dev' });

      if (deps.next || devDeps.next) framework = 'Next.js';
      else if (deps.react || devDeps.react) framework = 'React';
      else if (deps.vue || devDeps.vue) framework = 'Vue';
      else if (deps.express) framework = 'Express';
      else if (devDeps.electron) framework = 'Electron';

      if (scripts.dev) suggestedRunCommand = `${packageManager} run dev`;
      else if (scripts.start) suggestedRunCommand = `${packageManager} start`;
      if (scripts.test) suggestedTestCommand = `${packageManager} test`;
      if (scripts.build) suggestedBuildCommand = `${packageManager} run build`;
    } catch {
      // ignore malformed package.json
    }
  } else if (hasFile('pyproject.toml') || hasFile('requirements.txt') || entries.some((f) => f.endsWith('.py'))) {
    language = 'Python';
    framework = hasFile('manage.py') ? 'Django' : 'Python 3';
    packageManager = hasFile('uv.lock') ? 'uv' : 'pip';
    suggestedRunCommand = hasFile('main.py') ? 'python main.py' : hasFile('app.py') ? 'python app.py' : '';
    suggestedTestCommand = 'python -m unittest discover';
    suggestedBuildCommand = '';
  } else if (hasFile('pom.xml') || hasFile('build.gradle') || entries.some((f) => f.endsWith('.java'))) {
    language = 'Java';
    framework = hasFile('pom.xml') ? 'Maven' : hasFile('build.gradle') ? 'Gradle' : 'Java';
    packageManager = framework;
  } else if (hasFile('CMakeLists.txt') || entries.some((f) => f.endsWith('.cpp') || f.endsWith('.c'))) {
    language = entries.some((f) => f.endsWith('.cpp')) ? 'C++' : 'C';
    framework = hasFile('CMakeLists.txt') ? 'CMake' : 'Native';
  } else if (hasFile('index.html')) {
    language = 'HTML/CSS/JS';
    framework = 'Vanilla Web';
    if (hasFile('server.js')) suggestedRunCommand = 'node server.js';
    suggestedTestCommand = entries.some((f) => f.endsWith('.test.js')) ? 'node --test' : '';
  }

  let readmeExcerpt = '';
  const readmeFile = entries.find((e) => /^readme(\.md|\.txt)?$/i.test(e));
  if (readmeFile) {
    try {
      readmeExcerpt = fs.readFileSync(path.join(dir, readmeFile), 'utf8').slice(0, 600);
    } catch {
      // ignore
    }
  }

  const ignore = new Set(['node_modules', '.git', 'dist', 'release', '__pycache__', '.venv']);
  const recentFiles: Array<{ path: string; relativePath: string; mtime: string; size: number }> = [];
  let fileCount = 0;

  const walk = (current: string, depth: number) => {
    if (depth > 3 || fileCount > 400) return;
    let list: fs.Dirent[] = [];
    try { list = fs.readdirSync(current, { withFileTypes: true }); } catch { return; }
    for (const item of list) {
      if (ignore.has(item.name)) continue;
      const full = path.join(current, item.name);
      if (item.isDirectory()) {
        walk(full, depth + 1);
      } else if (item.isFile()) {
        fileCount += 1;
        try {
          const st = fs.statSync(full);
          recentFiles.push({
            path: full,
            relativePath: path.relative(dir, full),
            mtime: st.mtime.toISOString(),
            size: st.size,
          });
        } catch {
          // ignore
        }
      }
    }
  };
  walk(dir, 0);
  recentFiles.sort((a, b) => b.mtime.localeCompare(a.mtime));

  const git = await getGitStatus(dir);
  return {
    exists: true,
    language,
    framework,
    packageManager,
    dependencies: dependencies.slice(0, 120),
    scripts,
    git,
    fileCount,
    recentFiles: recentFiles.slice(0, 15),
    hasEnvFile: hasFile('.env'),
    readmeExcerpt,
    suggestedRunCommand,
    suggestedTestCommand,
    suggestedBuildCommand,
  };
}

export function readProjectEnv(projectId: string): Array<{ key: string; value: string }> {
  const proj = getProject(projectId);
  if (!proj) throw new Error('Project not found.');
  const envPath = path.join(proj.path, '.env');
  if (!fs.existsSync(envPath)) return [];
  const raw = fs.readFileSync(envPath, 'utf8');
  return raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#') && l.includes('='))
    .map((line) => {
      const idx = line.indexOf('=');
      return { key: line.slice(0, idx).trim(), value: line.slice(idx + 1).trim() };
    });
}

export function writeProjectEnv(projectId: string, vars: Array<{ key: string; value: string }>): void {
  const proj = getProject(projectId);
  if (!proj) throw new Error('Project not found.');
  const envPath = safeResolveInside(proj.path, '.env');
  const lines = vars
    .filter((v) => v.key.trim())
    .map((v) => `${v.key.trim()}=${v.value}`);
  fs.writeFileSync(envPath, lines.join('\n') + '\n', 'utf8');
  logActivity('project', 'info', `Updated .env for "${proj.name}"`, `${lines.length} variables saved`, proj.id);
}

export function createProjectBackup(projectId: string, backupRootDir: string, label?: string): ProjectBackup {
  const proj = getProject(projectId);
  if (!proj) throw new Error('Project not found.');
  if (!fs.existsSync(proj.path)) throw new Error('Project directory does not exist on disk.');

  const id = uid('bkp');
  const dest = path.join(backupRootDir, proj.id, id);
  const stats = copyDirRecursive(proj.path, dest);
  const backup: ProjectBackup = {
    id,
    projectId: proj.id,
    label: label?.trim() || `Backup ${new Date().toLocaleString()}`,
    backupPath: dest,
    fileCount: stats.fileCount,
    sizeBytes: stats.sizeBytes,
    createdAt: nowIso(),
  };

  execute(
    `INSERT INTO project_backups (id, project_id, label, backup_path, file_count, size_bytes, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [backup.id, backup.projectId, backup.label, backup.backupPath, backup.fileCount, backup.sizeBytes, backup.createdAt]
  );

  logActivity('project', 'success', `Created backup for "${proj.name}"`, `${backup.fileCount} files backed up`, proj.id);
  return backup;
}

export function listProjectBackups(projectId: string): ProjectBackup[] {
  const rows = queryAll<{
    id: string; project_id: string; label: string; backup_path: string;
    file_count: number; size_bytes: number; created_at: string;
  }>('SELECT * FROM project_backups WHERE project_id = ? ORDER BY created_at DESC', [projectId]);
  return rows.map((r) => ({
    id: r.id,
    projectId: r.project_id,
    label: r.label,
    backupPath: r.backup_path,
    fileCount: r.file_count,
    sizeBytes: r.size_bytes,
    createdAt: r.created_at,
  }));
}

export function restoreProjectBackup(backupId: string): void {
  const row = queryOne<{
    id: string; project_id: string; label: string; backup_path: string;
  }>('SELECT id, project_id, label, backup_path FROM project_backups WHERE id = ?', [backupId]);
  if (!row) throw new Error('Backup not found.');
  const proj = getProject(row.project_id);
  if (!proj) throw new Error('Project not found.');
  if (!fs.existsSync(row.backup_path)) throw new Error('Backup directory is missing on disk.');

  copyDirRecursive(row.backup_path, proj.path, new Set());
  logActivity('project', 'warning', `Restored "${proj.name}" from backup`, row.label, proj.id);
}

export function searchInProject(projectId: string, query: string): Array<{ relativePath: string; line: number; preview: string }> {
  const proj = getProject(projectId);
  if (!proj || !fs.existsSync(proj.path) || !query.trim()) return [];
  const q = query.toLowerCase();
  const ignore = new Set(['node_modules', '.git', 'dist', 'release', '__pycache__', '.venv']);
  const results: Array<{ relativePath: string; line: number; preview: string }> = [];

  const walk = (dir: string, depth: number) => {
    if (depth > 4 || results.length >= 60) return;
    let items: fs.Dirent[] = [];
    try { items = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const item of items) {
      if (results.length >= 60 || ignore.has(item.name)) continue;
      const full = path.join(dir, item.name);
      if (item.isDirectory()) {
        walk(full, depth + 1);
      } else if (item.isFile()) {
        try {
          const st = fs.statSync(full);
          if (st.size > 256 * 1024) continue;
          const content = fs.readFileSync(full, 'utf8');
          const lines = content.split(/\r?\n/);
          for (let i = 0; i < lines.length; i++) {
            if (lines[i].toLowerCase().includes(q)) {
              results.push({
                relativePath: path.relative(proj.path, full),
                line: i + 1,
                preview: lines[i].trim().slice(0, 140),
              });
              if (results.length >= 60) break;
            }
          }
        } catch {
          // skip binary/unreadable files
        }
      }
    }
  };
  walk(proj.path, 0);
  return results;
}
