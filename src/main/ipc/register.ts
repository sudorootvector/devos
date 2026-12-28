import path from 'path';
import { app, dialog, ipcMain, shell } from 'electron';
import { z } from 'zod';
import { LEARNING_LESSONS } from '../../shared/constants';
import { DashboardSummary } from '../../shared/types';
import { logger } from '../logger';
import { getDatabasePath } from '../store/database';
import { getSettings, updateSettings } from '../services/settings';
import { clearActivity, listActivity, markActivityRead } from '../services/activity';
import {
  createProject,
  createProjectBackup,
  duplicateProject,
  getProject,
  importProject,
  inspectProjectDir,
  listProjectBackups,
  listProjects,
  readProjectEnv,
  removeProject,
  restoreProjectBackup,
  searchInProject,
  updateProject,
  writeProjectEnv,
} from '../services/projects';
import {
  createProjectEntry,
  getFileTree,
  listRunningProcesses,
  openFolderInExplorer,
  openInVSCode,
  openTerminalAt,
  readProjectFile,
  startProjectProcess,
  stopProjectProcess,
  writeProjectFile,
} from '../services/codeStudio';
import {
  applyProposedChange,
  createAISession,
  deleteAISession,
  getOpenCodeStatus,
  getSessionMessages,
  listAISessions,
  sendAIMessage,
} from '../services/aiSessions';
import { detectAllIntegrations, setIntegrationConnected } from '../services/integrations';
import {
  deleteApiCollectionItem,
  executeSafeApiRequest,
  listAPICatalog,
  listApiCollections,
  parseOpenApiSpecFromUrl,
  refreshCatalogFromApisGuru,
  saveApiCollectionItem,
  saveApiCredential,
} from '../services/apiUniverse';
import {
  createDBConnection,
  deleteDBConnection,
  deleteSavedQuery,
  exportRowsToCsv,
  isDestructiveSql,
  listDBConnections,
  listDBTables,
  listSavedQueries,
  runDBQuery,
  saveDBQuery,
  testDBConnection,
} from '../services/databaseStudio';
import { listTestRuns, runProjectTest, runQuickApiSmokeTest } from '../services/testingLab';
import { checkDeploymentReadiness, listDeployments, runDeploymentBuild } from '../services/deployments';
import {
  createAutomation,
  deleteAutomation,
  listAutomationLogs,
  listAutomations,
  runAutomation,
  toggleAutomation,
} from '../services/automations';
import {
  deleteSnippet,
  exportSnippetsJson,
  importSnippetsJson,
  listSnippets,
  saveSnippet,
} from '../services/snippets';
import { globalSearch } from '../services/search';

function handle<T>(channel: string, fn: (event: Electron.IpcMainInvokeEvent, ...args: unknown[]) => Promise<T> | T): void {
  ipcMain.handle(channel, async (event, ...args) => {
    try {
      return { ok: true, data: await fn(event, ...args) };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      logger.error('ipc', `Handler "${channel}" failed`, { message });
      return { ok: false, error: message };
    }
  });
}

export function registerIpcHandlers(): void {
  const backupRoot = path.join(app.getPath('userData'), 'backups');

  // App / Settings / Dashboard
  handle('app:getInfo', () => ({
    version: app.getVersion(),
    platform: process.platform,
    arch: process.arch,
    electronVersion: process.versions.electron,
    nodeVersion: process.versions.node,
    userDataPath: app.getPath('userData'),
    dbPath: getDatabasePath(),
  }));

  handle('app:openExternal', async (_e, urlRaw) => {
    const url = z.string().url().parse(urlRaw);
    if (!url.startsWith('https://') && !url.startsWith('http://')) {
      throw new Error('Only HTTP/HTTPS URLs may be opened externally.');
    }
    await shell.openExternal(url);
    return true;
  });

  handle('app:selectDirectory', async () => {
    const res = await dialog.showOpenDialog({ properties: ['openDirectory', 'createDirectory'] });
    return res.canceled ? null : res.filePaths[0] || null;
  });

  handle('app:selectFile', async (_e, filtersRaw) => {
    const filters = Array.isArray(filtersRaw) ? filtersRaw : undefined;
    const res = await dialog.showOpenDialog({ properties: ['openFile'], filters });
    return res.canceled ? null : res.filePaths[0] || null;
  });

  handle('settings:get', () => getSettings());
  handle('settings:update', (_e, patch) => updateSettings(z.record(z.unknown()).parse(patch) as never));

  handle('dashboard:getSummary', async (): Promise<DashboardSummary> => {
    const projects = listProjects(false);
    const sessions = listAISessions();
    const activity = listActivity(12);
    const processes = listRunningProcesses().filter((p) => p.status === 'running');
    const settings = getSettings();
    const tests = listTestRuns();
    const integrations = await detectAllIntegrations();
    const connected = integrations.filter((i) => i.connected);

    return {
      projectsCount: projects.length,
      activeSessionsCount: sessions.length,
      connectedIntegrationsCount: connected.length,
      runningProcessesCount: processes.length,
      recentProjects: projects.slice(0, 5),
      recentSessions: sessions.slice(0, 4),
      recentActivity: activity.slice(0, 6),
      learningCompleted: settings.learningProgress.length,
      learningTotal: LEARNING_LESSONS.length,
      integrationsSummary: integrations.slice(0, 8).map((i) => ({ id: i.id, name: i.name, status: i.status })),
      healthSummary: {
        healthy: projects.filter((p) => !p.archived).length,
        needsAttention: tests.filter((t) => t.status === 'failed').length > 0 ? 1 : 0,
        lastTestStatus: tests.length === 0 ? 'none' : tests[0].status === 'passed' ? 'passed' : 'failed',
      },
    };
  });

  // Search
  handle('search:global', (_e, q) => globalSearch(z.string().parse(q ?? '')));

  // Projects
  handle('projects:list', (_e, includeArchived) => listProjects(includeArchived !== false));
  handle('projects:get', (_e, id) => getProject(z.string().parse(id)));
  handle('projects:create', (_e, input) => {
    const data = z.object({
      name: z.string().min(1).max(120),
      description: z.string().max(400).optional(),
      parentDir: z.string().optional(),
      template: z.string().optional(),
    }).parse(input);
    return createProject(data);
  });
  handle('projects:import', (_e, folderPath, name) =>
    importProject(z.string().min(1).parse(folderPath), typeof name === 'string' ? name : undefined)
  );
  handle('projects:update', (_e, id, patch) => updateProject(z.string().parse(id), z.record(z.unknown()).parse(patch) as never));
  handle('projects:duplicate', (_e, id) => duplicateProject(z.string().parse(id)));
  handle('projects:remove', (_e, id) => { removeProject(z.string().parse(id)); return true; });
  handle('projects:inspect', (_e, folderPath) => inspectProjectDir(z.string().min(1).parse(folderPath)));
  handle('projects:readEnv', (_e, id) => readProjectEnv(z.string().parse(id)));
  handle('projects:writeEnv', (_e, id, vars) => {
    const parsed = z.array(z.object({ key: z.string(), value: z.string() })).parse(vars);
    writeProjectEnv(z.string().parse(id), parsed);
    return true;
  });
  handle('projects:createBackup', (_e, id, label) =>
    createProjectBackup(z.string().parse(id), backupRoot, typeof label === 'string' ? label : undefined)
  );
  handle('projects:listBackups', (_e, id) => listProjectBackups(z.string().parse(id)));
  handle('projects:restoreBackup', (_e, backupId) => { restoreProjectBackup(z.string().parse(backupId)); return true; });
  handle('projects:search', (_e, id, query) => searchInProject(z.string().parse(id), z.string().parse(query)));

  // Code Studio
  handle('studio:fileTree', (_e, projectId) => getFileTree(z.string().parse(projectId)));
  handle('studio:readFile', (_e, projectId, relPath) => readProjectFile(z.string().parse(projectId), z.string().parse(relPath)));
  handle('studio:writeFile', (_e, projectId, relPath, content) => {
    writeProjectFile(z.string().parse(projectId), z.string().parse(relPath), z.string().parse(content));
    return true;
  });
  handle('studio:createEntry', (_e, projectId, relPath, isDir) => {
    createProjectEntry(z.string().parse(projectId), z.string().parse(relPath), z.boolean().parse(isDir));
    return true;
  });
  handle('studio:openVSCode', (_e, folderPath, filePath) =>
    openInVSCode(z.string().min(1).parse(folderPath), typeof filePath === 'string' ? filePath : undefined)
  );
  handle('studio:openTerminal', (_e, folderPath, term) =>
    openTerminalAt(z.string().min(1).parse(folderPath), typeof term === 'string' ? term : undefined)
  );
  handle('studio:openExplorer', async (_e, folderPath) => {
    await openFolderInExplorer(z.string().min(1).parse(folderPath));
    return true;
  });
  handle('studio:startProcess', (_e, input) => {
    const data = z.object({
      projectId: z.string().nullable(),
      label: z.string().min(1),
      command: z.string().min(1),
      cwd: z.string().min(1),
      port: z.number().nullable().optional(),
    }).parse(input);
    return startProjectProcess(data);
  });
  handle('studio:stopProcess', (_e, id) => stopProjectProcess(z.string().parse(id)));
  handle('studio:listProcesses', () => listRunningProcesses());

  // AI Sessions / OpenCode
  handle('ai:opencodeStatus', () => getOpenCodeStatus());
  handle('ai:listSessions', (_e, projectId) => listAISessions(typeof projectId === 'string' ? projectId : null));
  handle('ai:createSession', (_e, input) => {
    const data = z.object({
      projectId: z.string().nullable(),
      title: z.string().min(1).max(160),
      model: z.string().optional(),
    }).parse(input);
    return createAISession(data);
  });
  handle('ai:deleteSession', (_e, id) => { deleteAISession(z.string().parse(id)); return true; });
  handle('ai:getMessages', (_e, sessionId) => getSessionMessages(z.string().parse(sessionId)));
  handle('ai:sendMessage', (_e, sessionId, prompt) =>
    sendAIMessage(z.string().parse(sessionId), z.string().min(1).max(12000).parse(prompt))
  );
  handle('ai:applyChange', (_e, msgId, changeId, decision) =>
    applyProposedChange(
      z.string().parse(msgId),
      z.string().parse(changeId),
      z.enum(['accepted', 'rejected']).parse(decision)
    )
  );

  // Integrations
  handle('integrations:detectAll', () => detectAllIntegrations());
  handle('integrations:setConnected', (_e, id, connected) =>
    setIntegrationConnected(z.string().parse(id), z.boolean().parse(connected))
  );

  // API Universe
  handle('api:listCatalog', () => listAPICatalog());
  handle('api:refreshApisGuru', () => refreshCatalogFromApisGuru());
  handle('api:parseSpec', (_e, url) => parseOpenApiSpecFromUrl(z.string().url().parse(url)));
  handle('api:sendRequest', (_e, input) => {
    const data = z.object({
      method: z.string().min(1),
      url: z.string().url(),
      headers: z.record(z.string()).optional(),
      body: z.string().optional(),
      authSecretKey: z.string().optional(),
      authType: z.enum(['none', 'bearer', 'apiKey']).optional(),
      allowLocalTesting: z.boolean().optional(),
    }).parse(input);
    return executeSafeApiRequest(data);
  });
  handle('api:saveCredential', (_e, apiId, token) => {
    saveApiCredential(z.string().parse(apiId), z.string().parse(token));
    return true;
  });
  handle('api:listCollections', () => listApiCollections());
  handle('api:saveCollectionItem', (_e, item) => saveApiCollectionItem(z.object({
    collectionName: z.string().min(1),
    projectId: z.string().nullable(),
    name: z.string().min(1),
    method: z.string().min(1),
    url: z.string().min(1),
    headers: z.record(z.string()),
    body: z.string(),
    authType: z.enum(['none', 'bearer', 'apiKey']),
  }).parse(item)));
  handle('api:deleteCollectionItem', (_e, id) => { deleteApiCollectionItem(z.string().parse(id)); return true; });

  // Database Studio
  handle('db:listConnections', () => listDBConnections());
  handle('db:createConnection', (_e, input) => createDBConnection(z.object({
    name: z.string().min(1),
    type: z.enum(['sqlite', 'postgres', 'mysql']),
    filePath: z.string().optional(),
    host: z.string().optional(),
    port: z.number().optional(),
    database: z.string().optional(),
    username: z.string().optional(),
    password: z.string().optional(),
    projectId: z.string().nullable().optional(),
  }).parse(input)));
  handle('db:deleteConnection', (_e, id) => { deleteDBConnection(z.string().parse(id)); return true; });
  handle('db:testConnection', (_e, id) => testDBConnection(z.string().parse(id)));
  handle('db:listTables', (_e, id) => listDBTables(z.string().parse(id)));
  handle('db:isDestructive', (_e, sql) => isDestructiveSql(z.string().parse(sql)));
  handle('db:runQuery', (_e, id, sql) => runDBQuery(z.string().parse(id), z.string().min(1).parse(sql)));
  handle('db:listSavedQueries', () => listSavedQueries());
  handle('db:saveQuery', (_e, input) => saveDBQuery(z.object({
    connectionId: z.string().nullable(),
    name: z.string().min(1),
    sql: z.string().min(1),
  }).parse(input)));
  handle('db:deleteSavedQuery', (_e, id) => { deleteSavedQuery(z.string().parse(id)); return true; });
  handle('db:exportCsv', (_e, columns, rows) => exportRowsToCsv(
    z.array(z.string()).parse(columns),
    z.array(z.record(z.unknown())).parse(rows)
  ));

  // Testing Lab
  handle('tests:run', (_e, projectId, commandOverride, kind) =>
    runProjectTest(
      z.string().parse(projectId),
      typeof commandOverride === 'string' ? commandOverride : undefined,
      z.enum(['unit', 'audit', 'lint', 'api']).optional().parse(kind)
    )
  );
  handle('tests:apiSmoke', (_e, projectId, url) =>
    runQuickApiSmokeTest(z.string().parse(projectId), z.string().url().parse(url))
  );
  handle('tests:list', (_e, projectId) => listTestRuns(typeof projectId === 'string' ? projectId : undefined));

  // Deployments
  handle('deploy:checkReadiness', (_e, projectId) => checkDeploymentReadiness(z.string().parse(projectId)));
  handle('deploy:runBuild', (_e, input) => runDeploymentBuild(z.object({
    projectId: z.string().min(1),
    provider: z.enum(['docker', 'github-actions', 'local-build', 'custom']),
    environment: z.enum(['development', 'staging', 'production']),
    command: z.string().optional(),
    note: z.string().optional(),
  }).parse(input)));
  handle('deploy:list', (_e, projectId) => listDeployments(typeof projectId === 'string' ? projectId : undefined));

  // Automations
  handle('auto:list', () => listAutomations());
  handle('auto:create', (_e, input) => createAutomation(z.object({
    name: z.string().min(1),
    description: z.string().optional(),
    projectId: z.string().nullable(),
    triggerType: z.enum(['manual', 'file-change', 'schedule']),
    triggerConfig: z.string().optional(),
    actionType: z.enum(['run-command', 'run-tests', 'backup-project', 'check-deps', 'generate-docs']),
    actionConfig: z.string().optional(),
  }).parse(input)));
  handle('auto:toggle', (_e, id, enabled) => { toggleAutomation(z.string().parse(id), z.boolean().parse(enabled)); return true; });
  handle('auto:delete', (_e, id) => { deleteAutomation(z.string().parse(id)); return true; });
  handle('auto:run', (_e, id) => runAutomation(z.string().parse(id), backupRoot));
  handle('auto:logs', (_e, id) => listAutomationLogs(typeof id === 'string' ? id : undefined));

  // Snippets & Templates
  handle('snippets:list', () => listSnippets());
  handle('snippets:save', (_e, item) => saveSnippet(z.object({
    id: z.string().optional(),
    title: z.string().min(1),
    kind: z.enum(['code', 'command', 'config', 'sql', 'template', 'api-collection']),
    language: z.string(),
    collection: z.string(),
    content: z.string(),
    description: z.string(),
    tags: z.array(z.string()),
  }).parse(item)));
  handle('snippets:delete', (_e, id) => { deleteSnippet(z.string().parse(id)); return true; });
  handle('snippets:export', () => exportSnippetsJson());
  handle('snippets:import', (_e, raw) => importSnippetsJson(z.string().parse(raw)));

  // Activity
  handle('activity:list', (_e, limit) => listActivity(typeof limit === 'number' ? limit : 100));
  handle('activity:markRead', (_e, id) => { markActivityRead(typeof id === 'string' ? id : undefined); return true; });
  handle('activity:clear', () => { clearActivity(); return true; });
}
