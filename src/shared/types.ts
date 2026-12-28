export type AppMode = 'beginner' | 'advanced';
export type ThemeMode = 'dark' | 'light';

export type NavSection =
  | 'home'
  | 'projects'
  | 'code-studio'
  | 'ai-sessions'
  | 'integrations'
  | 'api-universe'
  | 'database-studio'
  | 'testing-lab'
  | 'deployments'
  | 'automations'
  | 'snippets'
  | 'activity'
  | 'learning'
  | 'settings';

export interface Project {
  id: string;
  name: string;
  description: string;
  path: string;
  language: string;
  framework: string;
  packageManager: string;
  template: string;
  archived: boolean;
  notes: string;
  docsSummary: string;
  tags: string[];
  lastOpenedAt: string;
  createdAt: string;
  updatedAt: string;
  runCommand: string;
  testCommand: string;
  buildCommand: string;
  devPort: number | null;
  isSample?: boolean;
}

export interface ProjectInspection {
  exists: boolean;
  language: string;
  framework: string;
  packageManager: string;
  dependencies: Array<{ name: string; version: string; kind: 'prod' | 'dev' }>;
  scripts: Record<string, string>;
  git: GitStatus;
  fileCount: number;
  recentFiles: Array<{ path: string; relativePath: string; mtime: string; size: number }>;
  hasEnvFile: boolean;
  readmeExcerpt: string;
  suggestedRunCommand: string;
  suggestedTestCommand: string;
  suggestedBuildCommand: string;
}

export interface GitStatus {
  isRepo: boolean;
  branch: string;
  ahead: number;
  behind: number;
  dirty: boolean;
  modified: string[];
  untracked: string[];
  lastCommit: string;
  remoteUrl: string;
}

export interface FileNode {
  name: string;
  path: string;
  relativePath: string;
  isDirectory: boolean;
  size: number;
  children?: FileNode[];
}

export interface ProjectBackup {
  id: string;
  projectId: string;
  label: string;
  backupPath: string;
  fileCount: number;
  sizeBytes: number;
  createdAt: string;
}

export interface RunningProcess {
  id: string;
  projectId: string | null;
  label: string;
  command: string;
  cwd: string;
  pid: number | null;
  status: 'running' | 'stopped' | 'error';
  port: number | null;
  url: string | null;
  startedAt: string;
  logs: string[];
}

export interface AISession {
  id: string;
  projectId: string | null;
  title: string;
  provider: 'opencode' | 'local-assistant';
  model: string;
  createdAt: string;
  updatedAt: string;
}

export interface AIMessage {
  id: string;
  sessionId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  proposedChanges?: ProposedFileChange[];
  suggestedCommand?: string;
  createdAt: string;
}

export interface ProposedFileChange {
  id: string;
  filePath: string;
  relativePath: string;
  description: string;
  originalContent: string;
  newContent: string;
  status: 'pending' | 'accepted' | 'rejected';
}

export type IntegrationStatus = 'installed' | 'connected' | 'disconnected' | 'unavailable';

export interface IntegrationInfo {
  id: string;
  name: string;
  category:
    | 'dev-tools'
    | 'terminals'
    | 'javascript'
    | 'python'
    | 'databases'
    | 'other';
  description: string;
  status: IntegrationStatus;
  version: string | null;
  executablePath: string | null;
  connected: boolean;
  setupSteps: string[];
  docsUrl: string;
  configHint: string;
  lastCheckedAt: string;
  error?: string;
}

export interface APIEntry {
  id: string;
  title: string;
  provider: string;
  category: string;
  description: string;
  version: string;
  openApiVersion: string;
  baseUrl: string;
  specUrl: string;
  docsUrl: string;
  authType: 'none' | 'apiKey' | 'oauth2' | 'bearer' | 'unknown';
  pricingNote: string;
  rateLimitNote: string;
  license: string;
  source: 'APIs.guru' | 'OpenAPI Catalog' | 'Official Spec' | 'Built-in Curated';
  operationalNote: string;
  endpoints?: APIEndpoint[];
}

export interface APIEndpoint {
  method: string;
  path: string;
  summary: string;
  description: string;
  parameters: Array<{ name: string; in: string; required: boolean; description: string; type: string }>;
  requestBodySchema?: string;
  responses: Array<{ code: string; description: string }>;
}

export interface APICollectionItem {
  id: string;
  collectionName: string;
  projectId: string | null;
  name: string;
  method: string;
  url: string;
  headers: Record<string, string>;
  body: string;
  authType: 'none' | 'bearer' | 'apiKey';
  createdAt: string;
}

export interface APIRequestResult {
  ok: boolean;
  status: number;
  statusText: string;
  durationMs: number;
  headers: Record<string, string>;
  body: string;
  truncated: boolean;
  sizeBytes: number;
  error?: string;
}

export interface DBConnection {
  id: string;
  name: string;
  type: 'sqlite' | 'postgres' | 'mysql';
  filePath?: string;
  host?: string;
  port?: number;
  database?: string;
  username?: string;
  hasPassword?: boolean;
  projectId: string | null;
  status: 'connected' | 'disconnected' | 'error';
  lastError?: string;
  createdAt: string;
}

export interface DBQueryResult {
  columns: string[];
  rows: Array<Record<string, unknown>>;
  rowCount: number;
  durationMs: number;
  message?: string;
  explanation?: string;
}

export interface DBSavedQuery {
  id: string;
  connectionId: string | null;
  name: string;
  sql: string;
  createdAt: string;
}

export interface TestRun {
  id: string;
  projectId: string;
  command: string;
  kind: 'unit' | 'audit' | 'lint' | 'api';
  status: 'passed' | 'failed' | 'error';
  passedCount: number;
  failedCount: number;
  skippedCount: number;
  durationMs: number;
  output: string;
  explanation: string;
  createdAt: string;
}

export interface DeploymentRecord {
  id: string;
  projectId: string;
  provider: 'docker' | 'github-actions' | 'local-build' | 'custom';
  environment: 'development' | 'staging' | 'production';
  command: string;
  status: 'succeeded' | 'failed' | 'cancelled' | 'unverified';
  durationMs: number;
  logs: string;
  note: string;
  createdAt: string;
}

export interface AutomationRule {
  id: string;
  name: string;
  description: string;
  projectId: string | null;
  enabled: boolean;
  triggerType: 'manual' | 'file-change' | 'schedule';
  triggerConfig: string;
  actionType: 'run-command' | 'run-tests' | 'backup-project' | 'check-deps' | 'generate-docs';
  actionConfig: string;
  lastRunAt: string | null;
  lastStatus: 'never' | 'succeeded' | 'failed';
  createdAt: string;
}

export interface AutomationLog {
  id: string;
  automationId: string;
  status: 'succeeded' | 'failed';
  output: string;
  durationMs: number;
  createdAt: string;
}

export interface SnippetItem {
  id: string;
  title: string;
  kind: 'code' | 'command' | 'config' | 'sql' | 'template' | 'api-collection';
  language: string;
  collection: string;
  content: string;
  description: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ActivityEvent {
  id: string;
  category: 'ai' | 'build' | 'test' | 'git' | 'integration' | 'automation' | 'deployment' | 'project' | 'system';
  level: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message: string;
  projectId: string | null;
  read: boolean;
  createdAt: string;
}

export interface HomeWidgetConfig {
  id: string;
  label: string;
  visible: boolean;
  order: number;
}

export interface AppSettings {
  mode: AppMode;
  theme: ThemeMode;
  onboardingCompleted: boolean;
  defaultProjectsDir: string;
  vscodePath: string;
  opencodePath: string;
  defaultTerminal: 'powershell' | 'cmd' | 'git-bash' | 'wsl';
  confirmAiFileChanges: boolean;
  confirmAiCommands: boolean;
  confirmApiRequests: boolean;
  confirmDestructiveSql: boolean;
  apiTimeoutMs: number;
  apiMaxResponseBytes: number;
  learningProgress: string[];
  homeWidgets: HomeWidgetConfig[];
}

export interface SearchResult {
  id: string;
  category: 'project' | 'session' | 'integration' | 'api' | 'database' | 'snippet' | 'setting' | 'doc' | 'command';
  title: string;
  subtitle: string;
  targetSection: NavSection;
  targetId?: string;
}

export interface DashboardSummary {
  projectsCount: number;
  activeSessionsCount: number;
  connectedIntegrationsCount: number;
  runningProcessesCount: number;
  recentProjects: Project[];
  recentSessions: AISession[];
  recentActivity: ActivityEvent[];
  learningCompleted: number;
  learningTotal: number;
  integrationsSummary: Array<{ id: string; name: string; status: IntegrationStatus }>;
  healthSummary: {
    healthy: number;
    needsAttention: number;
    lastTestStatus: 'passed' | 'failed' | 'none';
  };
}
