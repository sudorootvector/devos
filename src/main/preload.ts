import { contextBridge, ipcRenderer } from 'electron';

type IpcResult<T> = { ok: true; data: T } | { ok: false; error: string };

async function invoke<T>(channel: string, ...args: unknown[]): Promise<T> {
  const res = (await ipcRenderer.invoke(channel, ...args)) as IpcResult<T>;
  if (!res.ok) {
    throw new Error(res.error || `IPC call failed: ${channel}`);
  }
  return res.data;
}

const api = {
  invoke,
  app: {
    getInfo: () => invoke<{ version: string; platform: string; arch: string; electronVersion: string; nodeVersion: string; userDataPath: string; dbPath: string }>('app:getInfo'),
    openExternal: (url: string) => invoke<boolean>('app:openExternal', url),
    selectDirectory: () => invoke<string | null>('app:selectDirectory'),
    selectFile: (filters?: Array<{ name: string; extensions: string[] }>) => invoke<string | null>('app:selectFile', filters),
  },
  settings: {
    get: () => invoke('settings:get'),
    update: (patch: Record<string, unknown>) => invoke('settings:update', patch),
  },
  dashboard: {
    getSummary: () => invoke('dashboard:getSummary'),
  },
  search: {
    global: (q: string) => invoke('search:global', q),
  },
  projects: {
    list: (includeArchived = true) => invoke('projects:list', includeArchived),
    get: (id: string) => invoke('projects:get', id),
    create: (input: Record<string, unknown>) => invoke('projects:create', input),
    import: (folderPath: string, name?: string) => invoke('projects:import', folderPath, name),
    update: (id: string, patch: Record<string, unknown>) => invoke('projects:update', id, patch),
    duplicate: (id: string) => invoke('projects:duplicate', id),
    remove: (id: string) => invoke('projects:remove', id),
    inspect: (folderPath: string) => invoke('projects:inspect', folderPath),
    readEnv: (id: string) => invoke('projects:readEnv', id),
    writeEnv: (id: string, vars: Array<{ key: string; value: string }>) => invoke('projects:writeEnv', id, vars),
    createBackup: (id: string, label?: string) => invoke('projects:createBackup', id, label),
    listBackups: (id: string) => invoke('projects:listBackups', id),
    restoreBackup: (backupId: string) => invoke('projects:restoreBackup', backupId),
    search: (id: string, query: string) => invoke('projects:search', id, query),
  },
  studio: {
    fileTree: (projectId: string) => invoke('studio:fileTree', projectId),
    readFile: (projectId: string, relPath: string) => invoke('studio:readFile', projectId, relPath),
    writeFile: (projectId: string, relPath: string, content: string) => invoke('studio:writeFile', projectId, relPath, content),
    createEntry: (projectId: string, relPath: string, isDir: boolean) => invoke('studio:createEntry', projectId, relPath, isDir),
    openVSCode: (folderPath: string, filePath?: string) => invoke('studio:openVSCode', folderPath, filePath),
    openTerminal: (folderPath: string, term?: string) => invoke('studio:openTerminal', folderPath, term),
    openExplorer: (folderPath: string) => invoke('studio:openExplorer', folderPath),
    startProcess: (input: Record<string, unknown>) => invoke('studio:startProcess', input),
    stopProcess: (id: string) => invoke('studio:stopProcess', id),
    listProcesses: () => invoke('studio:listProcesses'),
  },
  ai: {
    opencodeStatus: () => invoke('ai:opencodeStatus'),
    listSessions: (projectId?: string | null) => invoke('ai:listSessions', projectId),
    createSession: (input: Record<string, unknown>) => invoke('ai:createSession', input),
    deleteSession: (id: string) => invoke('ai:deleteSession', id),
    getMessages: (sessionId: string) => invoke('ai:getMessages', sessionId),
    sendMessage: (sessionId: string, prompt: string) => invoke('ai:sendMessage', sessionId, prompt),
    applyChange: (msgId: string, changeId: string, decision: 'accepted' | 'rejected') => invoke('ai:applyChange', msgId, changeId, decision),
  },
  integrations: {
    detectAll: () => invoke('integrations:detectAll'),
    setConnected: (id: string, connected: boolean) => invoke('integrations:setConnected', id, connected),
  },
  api: {
    listCatalog: () => invoke('api:listCatalog'),
    refreshApisGuru: () => invoke('api:refreshApisGuru'),
    parseSpec: (url: string) => invoke('api:parseSpec', url),
    sendRequest: (input: Record<string, unknown>) => invoke('api:sendRequest', input),
    saveCredential: (apiId: string, token: string) => invoke('api:saveCredential', apiId, token),
    listCollections: () => invoke('api:listCollections'),
    saveCollectionItem: (item: Record<string, unknown>) => invoke('api:saveCollectionItem', item),
    deleteCollectionItem: (id: string) => invoke('api:deleteCollectionItem', id),
  },
  db: {
    listConnections: () => invoke('db:listConnections'),
    createConnection: (input: Record<string, unknown>) => invoke('db:createConnection', input),
    deleteConnection: (id: string) => invoke('db:deleteConnection', id),
    testConnection: (id: string) => invoke('db:testConnection', id),
    listTables: (id: string) => invoke('db:listTables', id),
    isDestructive: (sql: string) => invoke('db:isDestructive', sql),
    runQuery: (id: string, sql: string) => invoke('db:runQuery', id, sql),
    listSavedQueries: () => invoke('db:listSavedQueries'),
    saveQuery: (input: Record<string, unknown>) => invoke('db:saveQuery', input),
    deleteSavedQuery: (id: string) => invoke('db:deleteSavedQuery', id),
    exportCsv: (columns: string[], rows: Array<Record<string, unknown>>) => invoke('db:exportCsv', columns, rows),
  },
  tests: {
    run: (projectId: string, commandOverride?: string, kind?: string) => invoke('tests:run', projectId, commandOverride, kind),
    apiSmoke: (projectId: string, url: string) => invoke('tests:apiSmoke', projectId, url),
    list: (projectId?: string) => invoke('tests:list', projectId),
  },
  deploy: {
    checkReadiness: (projectId: string) => invoke('deploy:checkReadiness', projectId),
    runBuild: (input: Record<string, unknown>) => invoke('deploy:runBuild', input),
    list: (projectId?: string) => invoke('deploy:list', projectId),
  },
  auto: {
    list: () => invoke('auto:list'),
    create: (input: Record<string, unknown>) => invoke('auto:create', input),
    toggle: (id: string, enabled: boolean) => invoke('auto:toggle', id, enabled),
    delete: (id: string) => invoke('auto:delete', id),
    run: (id: string) => invoke('auto:run', id),
    logs: (id?: string) => invoke('auto:logs', id),
  },
  snippets: {
    list: () => invoke('snippets:list'),
    save: (item: Record<string, unknown>) => invoke('snippets:save', item),
    delete: (id: string) => invoke('snippets:delete', id),
    export: () => invoke('snippets:export'),
    import: (raw: string) => invoke('snippets:import', raw),
  },
  activity: {
    list: (limit?: number) => invoke('activity:list', limit),
    markRead: (id?: string) => invoke('activity:markRead', id),
    clear: () => invoke('activity:clear'),
  },
};

contextBridge.exposeInMainWorld('devos', api);
export type DevOSBridge = typeof api;
