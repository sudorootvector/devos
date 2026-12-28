import fs from 'fs';
import { IntegrationInfo } from '../../shared/types';
import { execute, queryAll } from '../store/database';
import { logActivity } from './activity';
import { nowIso, runExec } from './utils';

interface IntegrationSpec {
  id: string;
  name: string;
  category: IntegrationInfo['category'];
  description: string;
  bins: string[];
  versionArgs?: string[];
  knownPaths?: string[];
  setupSteps: string[];
  docsUrl: string;
  configHint: string;
}

const SPECS: IntegrationSpec[] = [
  // Development tools
  {
    id: 'vscode',
    name: 'Visual Studio Code',
    category: 'dev-tools',
    description: 'Primary code editor used by DevOS Code Studio.',
    bins: ['code', 'code.cmd'],
    versionArgs: ['--version'],
    knownPaths: [
      `${process.env.LOCALAPPDATA || ''}\\Programs\\Microsoft VS Code\\bin\\code.cmd`,
    ],
    setupSteps: ['Install VS Code from code.visualstudio.com', 'Enable "Add to PATH" during setup', 'Click Re-check Health'],
    docsUrl: 'https://code.visualstudio.com/docs',
    configHint: 'Configure custom executable path in Settings if needed.',
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    category: 'dev-tools',
    description: 'Primary AI coding agent for interactive sessions and code assistance.',
    bins: ['opencode'],
    versionArgs: ['--version'],
    setupSteps: ['Install OpenCode CLI (e.g. npm install -g opencode-ai)', 'Run "opencode auth login" to authenticate', 'Click Connect in DevOS'],
    docsUrl: 'https://opencode.ai/docs',
    configHint: 'Authentication is handled via OpenCode CLI.',
  },
  {
    id: 'git',
    name: 'Git',
    category: 'dev-tools',
    description: 'Version control for tracking changes, branches, and history.',
    bins: ['git'],
    versionArgs: ['--version'],
    knownPaths: ['C:\\Program Files\\Git\\cmd\\git.exe'],
    setupSteps: ['Install Git for Windows from git-scm.com', 'Restart DevOS after installation'],
    docsUrl: 'https://git-scm.com/doc',
    configHint: 'Used by Projects for status, branch, and commit history.',
  },
  {
    id: 'github',
    name: 'GitHub CLI (gh)',
    category: 'dev-tools',
    description: 'Connect GitHub repositories, pull requests, and GitHub Actions.',
    bins: ['gh'],
    versionArgs: ['--version'],
    setupSteps: ['Install GitHub CLI from cli.github.com', 'Run "gh auth login" in your terminal'],
    docsUrl: 'https://cli.github.com/manual/',
    configHint: 'Supports GitHub Actions status and repo workflows.',
  },
  {
    id: 'docker',
    name: 'Docker',
    category: 'dev-tools',
    description: 'Build and run containers for reproducible deployments.',
    bins: ['docker'],
    versionArgs: ['--version'],
    setupSteps: ['Install Docker Desktop for Windows', 'Ensure Docker Engine is running'],
    docsUrl: 'https://docs.docker.com/',
    configHint: 'Used by Deployment Centre for container builds.',
  },
  {
    id: 'wsl',
    name: 'WSL (Windows Subsystem for Linux)',
    category: 'dev-tools',
    description: 'Run Linux terminals and toolchains directly inside Windows.',
    bins: ['wsl'],
    versionArgs: ['--version'],
    setupSteps: ['Run "wsl --install" in an elevated PowerShell window', 'Reboot Windows'],
    docsUrl: 'https://learn.microsoft.com/windows/wsl/',
    configHint: 'Optional; DevOS works natively on Windows without WSL.',
  },
  // Terminals
  {
    id: 'powershell',
    name: 'PowerShell',
    category: 'terminals',
    description: 'Default Windows command shell and scripting environment.',
    bins: ['powershell'],
    versionArgs: ['-NoProfile', '-Command', '$PSVersionTable.PSVersion.ToString()'],
    setupSteps: ['Pre-installed on Windows'],
    docsUrl: 'https://learn.microsoft.com/powershell/',
    configHint: 'Default DevOS shell for project commands.',
  },
  {
    id: 'cmd',
    name: 'Command Prompt (CMD)',
    category: 'terminals',
    description: 'Classic Windows command-line interpreter.',
    bins: ['cmd'],
    knownPaths: ['C:\\Windows\\System32\\cmd.exe'],
    setupSteps: ['Pre-installed on Windows'],
    docsUrl: 'https://learn.microsoft.com/windows-server/administration/windows-commands/windows-commands',
    configHint: 'Available as an external terminal option.',
  },
  {
    id: 'git-bash',
    name: 'Git Bash',
    category: 'terminals',
    description: 'POSIX-style bash shell bundled with Git for Windows.',
    bins: [],
    knownPaths: ['C:\\Program Files\\Git\\git-bash.exe'],
    setupSteps: ['Included automatically when installing Git for Windows'],
    docsUrl: 'https://gitforwindows.org/',
    configHint: 'Useful for Linux-style shell scripts on Windows.',
  },
  // JavaScript ecosystem
  {
    id: 'node',
    name: 'Node.js',
    category: 'javascript',
    description: 'JavaScript runtime powering web servers, scripts, and tooling.',
    bins: ['node'],
    versionArgs: ['-v'],
    setupSteps: ['Install Node.js LTS from nodejs.org'],
    docsUrl: 'https://nodejs.org/docs/',
    configHint: 'Used to run JavaScript templates and Node tests.',
  },
  {
    id: 'npm',
    name: 'npm',
    category: 'javascript',
    description: 'Default package manager bundled with Node.js.',
    bins: ['npm', 'npm.cmd'],
    versionArgs: ['-v'],
    setupSteps: ['Bundled with Node.js'],
    docsUrl: 'https://docs.npmjs.com/',
    configHint: 'Used for installs, scripts, and security audits.',
  },
  {
    id: 'pnpm',
    name: 'pnpm',
    category: 'javascript',
    description: 'Fast, disk-space efficient package manager.',
    bins: ['pnpm', 'pnpm.cmd'],
    versionArgs: ['-v'],
    setupSteps: ['Install via: npm install -g pnpm'],
    docsUrl: 'https://pnpm.io/',
    configHint: 'Automatically detected when pnpm-lock.yaml exists.',
  },
  {
    id: 'yarn',
    name: 'Yarn',
    category: 'javascript',
    description: 'Alternative JavaScript package manager.',
    bins: ['yarn', 'yarn.cmd'],
    versionArgs: ['-v'],
    setupSteps: ['Install via: npm install -g yarn'],
    docsUrl: 'https://yarnpkg.com/',
    configHint: 'Automatically detected when yarn.lock exists.',
  },
  // Python ecosystem
  {
    id: 'python',
    name: 'Python',
    category: 'python',
    description: 'Popular language for automation, backend APIs, data, and AI.',
    bins: ['python', 'python3'],
    versionArgs: ['--version'],
    setupSteps: ['Install Python 3 from python.org', 'Check "Add python.exe to PATH"'],
    docsUrl: 'https://docs.python.org/3/',
    configHint: 'Used for Python templates and unittest runs.',
  },
  {
    id: 'pip',
    name: 'pip',
    category: 'python',
    description: 'Standard package installer for Python.',
    bins: ['pip', 'pip3'],
    versionArgs: ['--version'],
    setupSteps: ['Bundled with Python 3'],
    docsUrl: 'https://pip.pypa.io/',
    configHint: 'Installs packages from requirements.txt.',
  },
  {
    id: 'uv',
    name: 'uv',
    category: 'python',
    description: 'Extremely fast Python package and virtual environment manager.',
    bins: ['uv'],
    versionArgs: ['--version'],
    setupSteps: ['Install via Astral uv installer or pip install uv'],
    docsUrl: 'https://docs.astral.sh/uv/',
    configHint: 'Automatically detected when uv.lock exists.',
  },
  // Databases
  {
    id: 'sqlite',
    name: 'SQLite (Built-in Engine)',
    category: 'databases',
    description: 'Embedded SQL database powered by DevOS sql.js WebAssembly engine.',
    bins: [],
    setupSteps: ['Built into DevOS — zero setup required!'],
    docsUrl: 'https://www.sqlite.org/docs.html',
    configHint: 'Ready immediately in Database Studio.',
  },
  {
    id: 'postgres',
    name: 'PostgreSQL',
    category: 'databases',
    description: 'Advanced open-source relational database (client driver built in).',
    bins: ['psql'],
    versionArgs: ['--version'],
    setupSteps: ['DevOS includes the pg driver for remote/local connections', 'Optional: install PostgreSQL locally from postgresql.org'],
    docsUrl: 'https://www.postgresql.org/docs/',
    configHint: 'Connect directly in Database Studio with host, port, and credentials.',
  },
  {
    id: 'mysql',
    name: 'MySQL',
    category: 'databases',
    description: 'Widely used relational database (client driver built in).',
    bins: ['mysql'],
    versionArgs: ['--version'],
    setupSteps: ['DevOS includes the mysql2 driver for remote/local connections', 'Optional: install MySQL Server from dev.mysql.com'],
    docsUrl: 'https://dev.mysql.com/doc/',
    configHint: 'Connect directly in Database Studio.',
  },
  // Other
  {
    id: 'bruno',
    name: 'Bruno',
    category: 'other',
    description: 'Open-source, Git-friendly API client.',
    bins: ['bru'],
    versionArgs: ['--version'],
    setupSteps: ['Install Bruno from usebruno.com'],
    docsUrl: 'https://docs.usebruno.com/',
    configHint: 'Complements DevOS API Universe.',
  },
  {
    id: 'postman',
    name: 'Postman',
    category: 'other',
    description: 'API design and testing desktop platform.',
    bins: ['postman'],
    knownPaths: [`${process.env.LOCALAPPDATA || ''}\\Postman\\Postman.exe`],
    setupSteps: ['Install Postman from postman.com/downloads'],
    docsUrl: 'https://learning.postman.com/',
    configHint: 'Optional external API client.',
  },
  {
    id: 'figma',
    name: 'Figma Desktop',
    category: 'other',
    description: 'Collaborative UI design and prototyping tool.',
    bins: [],
    knownPaths: [`${process.env.LOCALAPPDATA || ''}\\Figma\\Figma.exe`],
    setupSteps: ['Install Figma Desktop or use figma.com in your browser'],
    docsUrl: 'https://help.figma.com/',
    configHint: 'API integration requires a Figma personal access token.',
  },
  {
    id: 'ssh',
    name: 'OpenSSH Client',
    category: 'other',
    description: 'Secure remote shell and server development connections.',
    bins: ['ssh'],
    versionArgs: ['-V'],
    setupSteps: ['Enable OpenSSH Client in Windows Optional Features'],
    docsUrl: 'https://learn.microsoft.com/windows-server/administration/openssh/',
    configHint: 'Used for SSH and remote dev workflows.',
  },
];

async function locateBinary(spec: IntegrationSpec): Promise<string | null> {
  for (const known of spec.knownPaths || []) {
    if (known && fs.existsSync(known)) return known;
  }
  const whereCmd = process.platform === 'win32' ? 'where.exe' : 'which';
  for (const bin of spec.bins) {
    const res = await runExec(whereCmd, [bin], { timeoutMs: 2500 });
    if (res.exitCode === 0) {
      const first = res.stdout.split(/\r?\n/).find((l) => l.trim().length > 0)?.trim();
      if (first) return first;
    }
  }
  return null;
}

async function getVersion(execPath: string, args?: string[]): Promise<string | null> {
  if (!args || args.length === 0) return null;
  const res = await runExec(execPath, args, {
    timeoutMs: 3000,
    shell: process.platform === 'win32' && /\.(cmd|bat)$/i.test(execPath),
  });
  const combined = `${res.stdout}\n${res.stderr}`.trim();
  if (!combined) return null;
  const line = combined.split(/\r?\n/)[0].trim();
  return line.slice(0, 80);
}

function getSavedStates(): Map<string, boolean> {
  const rows = queryAll<{ id: string; connected: number }>('SELECT id, connected FROM integrations_state');
  return new Map(rows.map((r) => [r.id, r.connected === 1]));
}

export async function detectAllIntegrations(): Promise<IntegrationInfo[]> {
  const saved = getSavedStates();
  const checkedAt = nowIso();

  const results = await Promise.all(
    SPECS.map(async (spec): Promise<IntegrationInfo> => {
      if (spec.id === 'sqlite') {
        const connected = saved.has('sqlite') ? !!saved.get('sqlite') : true;
        return {
          id: spec.id,
          name: spec.name,
          category: spec.category,
          description: spec.description,
          status: connected ? 'connected' : 'installed',
          version: 'sql.js WASM (built-in)',
          executablePath: 'embedded',
          connected,
          setupSteps: spec.setupSteps,
          docsUrl: spec.docsUrl,
          configHint: spec.configHint,
          lastCheckedAt: checkedAt,
        };
      }

      const execPath = await locateBinary(spec);
      const userConnected = !!saved.get(spec.id);

      if (!execPath) {
        return {
          id: spec.id,
          name: spec.name,
          category: spec.category,
          description: spec.description,
          status: 'unavailable',
          version: null,
          executablePath: null,
          connected: false,
          setupSteps: spec.setupSteps,
          docsUrl: spec.docsUrl,
          configHint: spec.configHint,
          lastCheckedAt: checkedAt,
        };
      }

      const version = await getVersion(execPath, spec.versionArgs);
      const status = userConnected ? 'connected' : 'installed';

      return {
        id: spec.id,
        name: spec.name,
        category: spec.category,
        description: spec.description,
        status,
        version,
        executablePath: execPath,
        connected: userConnected,
        setupSteps: spec.setupSteps,
        docsUrl: spec.docsUrl,
        configHint: spec.configHint,
        lastCheckedAt: checkedAt,
      };
    })
  );

  return results;
}

export async function setIntegrationConnected(id: string, connect: boolean): Promise<IntegrationInfo | null> {
  const all = await detectAllIntegrations();
  const target = all.find((i) => i.id === id);
  if (!target) return null;

  if (connect && target.status === 'unavailable') {
    throw new Error(`${target.name} is not installed or unavailable on this system. Follow setup instructions first.`);
  }

  execute(
    `INSERT INTO integrations_state (id, connected, config_json, updated_at)
     VALUES (?, ?, '{}', ?)
     ON CONFLICT(id) DO UPDATE SET connected = excluded.connected, updated_at = excluded.updated_at`,
    [id, connect ? 1 : 0, nowIso()]
  );

  logActivity(
    'integration',
    connect ? 'success' : 'info',
    `${connect ? 'Connected' : 'Disconnected'} ${target.name}`,
    connect ? `Executable: ${target.executablePath || 'embedded'}` : 'Marked as disconnected.',
    null
  );

  return {
    ...target,
    connected: connect,
    status: connect ? 'connected' : target.executablePath ? 'installed' : 'unavailable',
  };
}
