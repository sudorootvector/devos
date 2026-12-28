import { APIEntry, AppSettings, HomeWidgetConfig, SnippetItem } from './types';

export const DEFAULT_HOME_WIDGETS: HomeWidgetConfig[] = [
  { id: 'quick-actions', label: 'Quick Actions', visible: true, order: 0 },
  { id: 'recent-projects', label: 'Recent Projects', visible: true, order: 1 },
  { id: 'running-servers', label: 'Running Servers', visible: true, order: 2 },
  { id: 'ai-sessions', label: 'Recent AI Sessions', visible: true, order: 3 },
  { id: 'project-health', label: 'Project Health', visible: true, order: 4 },
  { id: 'integrations-status', label: 'Integration Status', visible: true, order: 5 },
  { id: 'recent-activity', label: 'Recent Activity', visible: true, order: 6 },
  { id: 'learning-progress', label: 'Learning Progress', visible: true, order: 7 },
];

export const DEFAULT_SETTINGS: AppSettings = {
  mode: 'beginner',
  theme: 'dark',
  onboardingCompleted: false,
  defaultProjectsDir: '',
  vscodePath: '',
  opencodePath: '',
  defaultTerminal: 'powershell',
  confirmAiFileChanges: true,
  confirmAiCommands: true,
  confirmApiRequests: true,
  confirmDestructiveSql: true,
  apiTimeoutMs: 12000,
  apiMaxResponseBytes: 1024 * 1024 * 2,
  learningProgress: [],
  homeWidgets: DEFAULT_HOME_WIDGETS,
};

export interface LearningLesson {
  id: string;
  title: string;
  category: 'getting-started' | 'git' | 'api' | 'database' | 'terminal' | 'debugging';
  duration: string;
  summary: string;
  steps: string[];
  tip: string;
}

export const LEARNING_LESSONS: LearningLesson[] = [
  {
    id: 'lesson-5min',
    title: '5-Minute Getting Started Guide',
    category: 'getting-started',
    duration: '5 min',
    summary: 'Learn the complete DevOS workflow from opening a project to running it and asking AI for help.',
    steps: [
      'Open the Projects tab and create a new project from a template (or open the ready-made Sample Project).',
      'Click "Open in Code Studio" to inspect files, check Git status, or launch Visual Studio Code.',
      'Open AI Sessions to start a conversation with OpenCode and ask it to explain or improve a file.',
      'Click "Run Project" in Code Studio or the top bar to start the local server and view live output.',
      'Use Ctrl+Shift+P anytime to jump to any tool, command, or setting.',
    ],
    tip: 'Stay in Beginner Mode until you are comfortable — switch to Advanced Mode in the sidebar whenever you want more controls.',
  },
  {
    id: 'lesson-git',
    title: 'Git Fundamentals',
    category: 'git',
    duration: '4 min',
    summary: 'Understand branches, commits, and why saving snapshots of your code protects your work.',
    steps: [
      'A repository (repo) tracks every change made to your project folder.',
      'A branch lets you experiment safely without breaking the main working version.',
      'Checking "Modified" and "Untracked" files in Projects shows what changed since your last save.',
      'Use DevOS Backups before big refactors for an extra safety net.',
    ],
    tip: 'Commit small, clear changes often — like "Add login button" instead of "Everything".',
  },
  {
    id: 'lesson-api',
    title: 'API Fundamentals',
    category: 'api',
    duration: '4 min',
    summary: 'Discover how apps talk to each other using HTTP requests and JSON responses.',
    steps: [
      'GET reads data, POST creates data, PUT/PATCH updates data, and DELETE removes data.',
      'HTTP status codes tell you what happened: 200 = OK, 401 = Needs Auth, 404 = Not Found, 500 = Server Error.',
      'Open API Universe to browse OpenAPI specifications and test safe endpoints directly.',
      'Always store API keys securely — never paste secrets into public code.',
    ],
    tip: 'Start with a public no-auth API like Open-Meteo or GitHub public repos to practice.',
  },
  {
    id: 'lesson-db',
    title: 'Database Basics',
    category: 'database',
    duration: '5 min',
    summary: 'Learn how SQL tables store structured app data and how to query them safely.',
    steps: [
      'A table is like a spreadsheet: rows are records, columns are fields.',
      'SELECT reads rows: SELECT * FROM users LIMIT 10;',
      'Always test a SELECT query with the same WHERE clause before running UPDATE or DELETE.',
      'Use SQLite in Database Studio for quick local apps with zero server setup.',
    ],
    tip: 'DevOS asks for confirmation before running destructive SQL like DROP or DELETE.',
  },
  {
    id: 'lesson-terminal',
    title: 'Terminal Basics',
    category: 'terminal',
    duration: '3 min',
    summary: 'Get comfortable with the essential shell commands used every day on Windows.',
    steps: [
      'pwd shows your current folder; ls or dir lists files inside it.',
      'cd folder-name moves into a folder; cd .. moves up one level.',
      'npm install installs project packages; npm test runs automated checks.',
      'Ctrl+C stops a running server or command cleanly.',
    ],
    tip: 'If a command fails, read the last 5 lines of output — the actual reason is usually right there.',
  },
  {
    id: 'lesson-debug',
    title: 'Debugging Made Simple',
    category: 'debugging',
    duration: '4 min',
    summary: 'A repeatable 4-step checklist to find and fix bugs calmly.',
    steps: [
      'Reproduce the issue reliably and note the exact error message.',
      'Open Testing Lab to run automated checks and inspect failure explanations.',
      'Read the file and line number mentioned in the stack trace.',
      'Ask AI Sessions to explain the error with your project context attached.',
    ],
    tip: 'Change one thing at a time when debugging so you know what actually fixed it.',
  },
];

export const GLOSSARY_TERMS: Array<{ term: string; meaning: string; example?: string }> = [
  { term: 'Repository (Repo)', meaning: 'A project folder tracked by Git so you can save history and collaborate.' },
  { term: 'API', meaning: 'Application Programming Interface — a structured way for software to request or send data.' },
  { term: 'OpenAPI', meaning: 'A standard JSON/YAML blueprint describing an API’s endpoints, inputs, and outputs.' },
  { term: 'Localhost', meaning: 'Your own computer acting as a web server, usually reached at http://localhost:3000.' },
  { term: 'Environment Variable', meaning: 'A named setting (like API_KEY or PORT) stored outside your source code for safety.' },
  { term: 'Dependency', meaning: 'An external library or package that your project uses instead of writing from scratch.' },
  { term: 'SQLite', meaning: 'A lightweight, file-based SQL database that needs no separate server installation.' },
  { term: 'Terminal / Shell', meaning: 'A text window (PowerShell, CMD, Git Bash) for running developer commands directly.' },
  { term: 'IPC', meaning: 'Inter-Process Communication — how DevOS safely connects its UI window to system tools.' },
  { term: 'SSRF', meaning: 'Server-Side Request Forgery — a security risk DevOS mitigates by blocking unsafe internal requests.' },
];

export const BUILTIN_API_CATALOG: APIEntry[] = [
  {
    id: 'github-rest',
    title: 'GitHub REST API',
    provider: 'GitHub',
    category: 'Developer Platforms',
    description: 'Manage repositories, issues, pull requests, workflows, and developer profiles programmatically.',
    version: '2022-11-28',
    openApiVersion: '3.0.3',
    baseUrl: 'https://api.github.com',
    specUrl: 'https://raw.githubusercontent.com/github/rest-api-description/main/descriptions/api.github.com/api.github.com.json',
    docsUrl: 'https://docs.github.com/en/rest',
    authType: 'bearer',
    pricingNote: 'Free tier available; paid enterprise plans',
    rateLimitNote: '60 req/hr unauthenticated; 5,000 req/hr authenticated',
    license: 'MIT / GitHub Terms',
    source: 'Official Spec',
    operationalNote: 'Live calls require internet access and optional Personal Access Token for private resources.',
    endpoints: [
      { method: 'GET', path: '/zen', summary: 'Get a random GitHub Zen philosophy quote', description: 'Lightweight public endpoint useful for verifying connectivity.', parameters: [], responses: [{ code: '200', description: 'Plain text quote' }] },
      { method: 'GET', path: '/repos/{owner}/{repo}', summary: 'Get repository metadata', description: 'Returns stars, language, license, and default branch for a public or authorized repo.', parameters: [{ name: 'owner', in: 'path', required: true, description: 'Repository owner', type: 'string' }, { name: 'repo', in: 'path', required: true, description: 'Repository name', type: 'string' }], responses: [{ code: '200', description: 'Repository JSON' }, { code: '404', description: 'Not found' }] },
      { method: 'GET', path: '/users/{username}/repos', summary: 'List public repositories for a user', description: 'Fetches public repositories owned by the specified user.', parameters: [{ name: 'username', in: 'path', required: true, description: 'GitHub username', type: 'string' }], responses: [{ code: '200', description: 'Array of repositories' }] },
    ],
  },
  {
    id: 'open-meteo',
    title: 'Open-Meteo Weather API',
    provider: 'Open-Meteo',
    category: 'Data & Weather',
    description: 'Free, open-source weather forecast API with no API key required for non-commercial use.',
    version: '1.0',
    openApiVersion: '3.0.1',
    baseUrl: 'https://api.open-meteo.com',
    specUrl: 'https://raw.githubusercontent.com/open-meteo/open-meteo/main/openapi.yml',
    docsUrl: 'https://open-meteo.com/en/docs',
    authType: 'none',
    pricingNote: 'Free for non-commercial use; paid plans for commercial',
    rateLimitNote: '10,000 calls/day free tier',
    license: 'CC BY 4.0',
    source: 'Built-in Curated',
    operationalNote: 'No API key required; requires internet connection.',
    endpoints: [
      { method: 'GET', path: '/v1/forecast', summary: 'Get weather forecast by coordinates', description: 'Returns hourly or current temperature, wind speed, and conditions.', parameters: [{ name: 'latitude', in: 'query', required: true, description: 'Latitude (e.g. 51.5074)', type: 'number' }, { name: 'longitude', in: 'query', required: true, description: 'Longitude (e.g. -0.1278)', type: 'number' }, { name: 'current_weather', in: 'query', required: false, description: 'Set true for current conditions', type: 'boolean' }], responses: [{ code: '200', description: 'Forecast JSON' }] },
    ],
  },
  {
    id: 'jsonplaceholder',
    title: 'JSONPlaceholder Fake REST API',
    provider: 'JSONPlaceholder',
    category: 'Testing & Prototyping',
    description: 'Free fake online REST API ideal for learning HTTP requests, testing prototypes, and writing demos.',
    version: '1.0',
    openApiVersion: '3.0.0',
    baseUrl: 'https://jsonplaceholder.typicode.com',
    specUrl: '',
    docsUrl: 'https://jsonplaceholder.typicode.com/guide/',
    authType: 'none',
    pricingNote: 'Free',
    rateLimitNote: 'Fair-use community limits',
    license: 'MIT',
    source: 'Built-in Curated',
    operationalNote: 'Mutations (POST/PUT/DELETE) are simulated server-side and not persisted.',
    endpoints: [
      { method: 'GET', path: '/posts', summary: 'List sample posts', description: 'Returns 100 sample blog posts.', parameters: [], responses: [{ code: '200', description: 'Array of posts' }] },
      { method: 'GET', path: '/users', summary: 'List sample users', description: 'Returns 10 sample users with address and company data.', parameters: [], responses: [{ code: '200', description: 'Array of users' }] },
      { method: 'POST', path: '/posts', summary: 'Create a simulated post', description: 'Echoes back a created post with an assigned ID.', parameters: [], requestBodySchema: '{ "title": "Hello", "body": "World", "userId": 1 }', responses: [{ code: '201', description: 'Created post' }] },
    ],
  },
  {
    id: 'openai-api',
    title: 'OpenAI Platform API',
    provider: 'OpenAI',
    category: 'AI & Machine Learning',
    description: 'Access language models, embeddings, audio transcription, and vision APIs.',
    version: '2.3.0',
    openApiVersion: '3.0.0',
    baseUrl: 'https://api.openai.com/v1',
    specUrl: 'https://raw.githubusercontent.com/openai/openai-openapi/master/openapi.yaml',
    docsUrl: 'https://platform.openai.com/docs/api-reference',
    authType: 'bearer',
    pricingNote: 'Paid (usage-based billing)',
    rateLimitNote: 'Tier-based RPM/TPM limits',
    license: 'Proprietary Terms',
    source: 'Official Spec',
    operationalNote: 'Requires a valid OpenAI API key stored securely in your credentials.',
    endpoints: [
      { method: 'GET', path: '/models', summary: 'List available models', description: 'Lists currently available models and basic metadata.', parameters: [], responses: [{ code: '200', description: 'Model list JSON' }, { code: '401', description: 'Invalid or missing API key' }] },
    ],
  },
  {
    id: 'cloudflare-api',
    title: 'Cloudflare API',
    provider: 'Cloudflare',
    category: 'Cloud & Storage',
    description: 'Manage DNS records, Workers, R2 storage, Pages deployments, and security rules.',
    version: '4.0.0',
    openApiVersion: '3.0.3',
    baseUrl: 'https://api.cloudflare.com/client/v4',
    specUrl: '',
    docsUrl: 'https://developers.cloudflare.com/api/',
    authType: 'bearer',
    pricingNote: 'Free tier available; paid usage tiers',
    rateLimitNote: '1,200 requests per 5 minutes',
    license: 'Proprietary Terms',
    source: 'OpenAPI Catalog',
    operationalNote: 'Requires a scoped Cloudflare API token.',
    endpoints: [
      { method: 'GET', path: '/user/tokens/verify', summary: 'Verify API token', description: 'Checks whether the supplied bearer token is active.', parameters: [], responses: [{ code: '200', description: 'Verification status' }] },
    ],
  },
  {
    id: 'stripe-api',
    title: 'Stripe Payments API',
    provider: 'Stripe',
    category: 'Cloud & Storage',
    description: 'Accept payments, manage subscriptions, invoices, and checkout sessions.',
    version: '2024-06-20',
    openApiVersion: '3.0.0',
    baseUrl: 'https://api.stripe.com/v1',
    specUrl: 'https://raw.githubusercontent.com/stripe/openapi/master/openapi/spec3.json',
    docsUrl: 'https://docs.stripe.com/api',
    authType: 'bearer',
    pricingNote: 'Free sandbox test mode; transaction fees in live mode',
    rateLimitNote: '100 read/write req/sec in live mode',
    license: 'Apache 2.0 (spec)',
    source: 'Official Spec',
    operationalNote: 'Use test-mode keys only while developing.',
    endpoints: [
      { method: 'GET', path: '/balance', summary: 'Retrieve account balance', description: 'Returns available and pending balances.', parameters: [], responses: [{ code: '200', description: 'Balance object' }] },
    ],
  },
  {
    id: 'apis-guru-directory',
    title: 'APIs.guru OpenAPI Directory',
    provider: 'APIs.guru',
    category: 'Developer Platforms',
    description: 'Open-source directory of machine-readable OpenAPI 2 & 3 specifications for thousands of public APIs.',
    version: '2.2.0',
    openApiVersion: '3.0.1',
    baseUrl: 'https://api.apis.guru/v2',
    specUrl: 'https://api.apis.guru/v2/list.json',
    docsUrl: 'https://apis.guru/',
    authType: 'none',
    pricingNote: 'Free & open source',
    rateLimitNote: 'Public CDN fair use',
    license: 'CC0 1.0',
    source: 'APIs.guru',
    operationalNote: 'DevOS fetches from this directory when you click "Refresh from APIs.guru".',
    endpoints: [
      { method: 'GET', path: '/providers.json', summary: 'List API providers', description: 'Returns a list of all indexed API provider domains.', parameters: [], responses: [{ code: '200', description: 'Providers JSON' }] },
      { method: 'GET', path: '/metrics.json', summary: 'Directory metrics', description: 'Returns counts of indexed APIs and specs.', parameters: [], responses: [{ code: '200', description: 'Metrics JSON' }] },
    ],
  },
  {
    id: 'notion-api',
    title: 'Notion API',
    provider: 'Notion',
    category: 'Productivity',
    description: 'Read and update Notion pages, databases, blocks, and comments.',
    version: '2022-06-28',
    openApiVersion: '3.0.1',
    baseUrl: 'https://api.notion.com/v1',
    specUrl: '',
    docsUrl: 'https://developers.notion.com/reference/intro',
    authType: 'bearer',
    pricingNote: 'Free tier available; paid workspace plans',
    rateLimitNote: 'Average 3 requests/sec',
    license: 'Notion Developer Terms',
    source: 'OpenAPI Catalog',
    operationalNote: 'Requires a Notion internal integration token and shared page access.',
    endpoints: [
      { method: 'POST', path: '/search', summary: 'Search pages and databases', description: 'Searches all pages and databases shared with the integration.', parameters: [], responses: [{ code: '200', description: 'Search results' }] },
    ],
  },
];

export const BUILTIN_SNIPPETS: Omit<SnippetItem, 'id' | 'createdAt' | 'updatedAt'>[] = [
  {
    title: 'Fetch JSON with Error Handling',
    kind: 'code',
    language: 'typescript',
    collection: 'Web Essentials',
    description: 'Safe async helper for calling REST APIs with timeout and status validation.',
    tags: ['fetch', 'api', 'typescript'],
    content: `export async function fetchJson<T>(url: string, timeoutMs = 10000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(\`HTTP \${res.status}: \${res.statusText}\`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}`,
  },
  {
    title: 'Git Status & Last 5 Commits',
    kind: 'command',
    language: 'powershell',
    collection: 'Git Shortcuts',
    description: 'Quickly inspect working tree status and recent commit history.',
    tags: ['git', 'history'],
    content: 'git status -sb; git log -n 5 --oneline --decorate',
  },
  {
    title: 'SQLite Recent Rows Query',
    kind: 'sql',
    language: 'sql',
    collection: 'Database Basics',
    description: 'Inspect the 25 most recent records in a table.',
    tags: ['sql', 'sqlite'],
    content: 'SELECT * FROM your_table ORDER BY rowid DESC LIMIT 25;',
  },
  {
    title: 'Basic .gitignore (Node + Python + VS Code)',
    kind: 'config',
    language: 'text',
    collection: 'Project Configs',
    description: 'Prevents committing dependencies, build artifacts, secrets, and local IDE noise.',
    tags: ['git', 'config'],
    content: `node_modules/
dist/
release/
.env
.env.local
__pycache__/
.venv/
*.log
.DS_Store
Thumbs.db`,
  },
];

export const PROJECT_TEMPLATES = [
  {
    id: 'html-starter',
    name: 'HTML / CSS / JS Website',
    language: 'JavaScript',
    framework: 'Vanilla Web',
    description: 'Beginner-friendly interactive website with zero build tools required.',
    runCommand: 'node server.js',
    testCommand: 'node --test',
    buildCommand: 'echo Static site ready',
    devPort: 3456,
  },
  {
    id: 'node-api',
    name: 'Node.js HTTP API',
    language: 'JavaScript',
    framework: 'Node.js',
    description: 'Lightweight REST API server with built-in health check and unit test.',
    runCommand: 'node index.js',
    testCommand: 'node --test',
    buildCommand: 'node --check index.js',
    devPort: 3457,
  },
  {
    id: 'python-script',
    name: 'Python Starter App',
    language: 'Python',
    framework: 'Python 3',
    description: 'Clean Python application with a unittest test suite.',
    runCommand: 'python main.py',
    testCommand: 'python -m unittest discover -s tests',
    buildCommand: 'python -m py_compile main.py',
    devPort: null,
  },
  {
    id: 'react-vite-ts',
    name: 'TypeScript + React App',
    language: 'TypeScript',
    framework: 'React',
    description: 'Modern component structure ready for Vite and TypeScript.',
    runCommand: 'npm run dev',
    testCommand: 'npm test',
    buildCommand: 'npm run build',
    devPort: 5173,
  },
];
