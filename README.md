<div align="center">

<img src="assets/hero-banner.svg" alt="DevOS Animated Hero Banner" width="100%" />

<br />

[![Platform](https://img.shields.io/badge/Platform-Windows%20(x64)-0078D6?style=for-the-badge&logo=windows&logoColor=white)](#build--installation)
[![Electron](https://img.shields.io/badge/Electron-33-47848F?style=for-the-badge&logo=electron&logoColor=white)](#tech-stack)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](#tech-stack)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](#tech-stack)
[![SQLite](https://img.shields.io/badge/SQLite-sql.js-003B57?style=for-the-badge&logo=sqlite&logoColor=white)](#tech-stack)
[![Tests](https://img.shields.io/badge/Tests-6%2F6%20Passing-22C55E?style=for-the-badge)](#automated-testing)
[![License: MIT](https://img.shields.io/badge/License-MIT-6366F1?style=for-the-badge)](#license)

<br />

*An all-in-one desktop developer workspace for Windows — powerful enough for experienced engineers, yet intuitive enough for a complete beginner to master in **5 minutes**.*

[✨ Why DevOS](#-why-devos) • [🚀 5-Minute Workflow](#-the-5-minute-beginner-experience) • [🧩 Core Modules](#-core-modules) • [🔌 Integrations](#-supported-integrations) • [🛡️ Security](#️-security--architecture) • [📦 Build & Install](#-build--installation)

</div>

---

## ✨ Why DevOS?

Modern software development often forces beginners and professionals alike to juggle a dozen disconnected tools: project folders, terminals, editors, AI coding agents, API clients, database browsers, test runners, deployment dashboards, and automation scripts.

**DevOS** unifies the entire lifecycle into one calm, fast, keyboard-accessible Windows desktop application—without replacing the tools you already love (like **Visual Studio Code** and **OpenCode**).

| Experience | What You Get |
| :--- | :--- |
| **🟢 Beginner Mode** | Essential controls, plain-English explanations, guided 5-minute onboarding, and a safe ready-made **Welcome Sample App**. |
| **🔵 Advanced Mode** | Full dependency trees, custom commands, granular security toggles, and multi-environment workflows without changing your project. |
| **⚡ Real Functionality** | Every module executes real system checks, real SQL queries, real HTTP requests, real test suites, and real process management. |
| **🎨 Dark & Light Themes** | Minimalist, high-contrast UI designed for everyday focus. |

---

## 🚀 The 5-Minute Beginner Experience

<div align="center">
  <img src="assets/workflow-preview.svg" alt="DevOS Live 5-Minute Workflow" width="100%" />
</div>

<br />

Anyone new to coding can go from zero to a running application in five steps:

1. **Launch DevOS** — Interactive onboarding walks you through the workspace and prepares a safe **Welcome Sample App**.
2. **Create or Import a Project** — Start from built-in templates (`HTML/CSS/JS`, `Node.js API`, `Python`, `React + TypeScript`) or import any existing folder.
3. **Open in Code Studio** — Browse files, make quick edits, or launch **Visual Studio Code** and your terminal in one click.
4. **Ask OpenCode for Help** — Start a project-aware AI session to summarize your code, debug errors, or suggest tests.
5. **Run & View Output** — Start your local dev server, view live logs, and preview the running app directly inside DevOS.

> **Keyboard Shortcuts**
> - `Ctrl + Shift + P` — Open the global **Command Palette**
> - `Ctrl + K` — Open **Global Search** across projects, sessions, APIs, databases, snippets, and docs

---

## 🧩 Core Modules

| Module | What It Does |
| :--- | :--- |
| **🏠 Home (Command Centre)** | Customizable, reorderable, and hideable widgets for quick actions, recent projects, running dev servers, AI sessions, project health, integration status, activity, and learning progress. |
| **📁 Projects** | Create, import, duplicate, rename, and archive projects. Auto-detects language, framework, package manager, dependencies, and Git status. Includes `.env` editor, notes, full-text file search, and one-click backups/restore points. |
| **💻 Code Studio** | Integrated VS Code launcher, terminal launcher (`PowerShell`, `CMD`, `Git Bash`, `WSL`), project file tree & quick editor, dev server process runner, live log viewer, and sandboxed browser preview. |
| **✨ AI Sessions (OpenCode)** | Project-aware AI chat integrated with the OpenCode CLI. Supports session organization by project, permission-gated file change diffs (`Accept` / `Reject`), and honest local project summaries when OpenCode is not yet installed. |
| **🔌 Integrations Hub** | Automatic local detection (`installed`, `connected`, `disconnected`, `unavailable`) with health checks, version reporting, and setup guides. |
| **🌐 API Universe** | Curated + live **APIs.guru** OpenAPI 2 & 3 discovery, endpoint explorer, code generation, saved collections, DPAPI credential storage, and an **SSRF-protected** HTTP playground. |
| **🗄️ Database Studio** | Connect to **SQLite** (built-in `sql.js`), **PostgreSQL** (`pg`), and **MySQL** (`mysql2`). Browse tables, run SQL with plain-English explanations, save queries, export CSV, and confirm destructive SQL. |
| **🧪 Testing Lab** | Run project unit tests, parse pass/fail counts, explain common failures, run `npm audit` dependency vulnerability checks, execute API smoke tests, and track test history. |
| **🚀 Deployment Centre** | Readiness checklist (build command, Git, Dockerfile, GitHub Actions, `.env`), local build verification, and deployment logs (honestly marks unverified remote deploys as `unverified`). |
| **⚡ Automations** | Visual `Trigger → Action` workflow builder (backups, test runs, doc generation, dependency checks, shell commands) with enable/disable controls and execution logs. |
| **📚 Snippets & Templates** | Reusable code snippets, terminal commands, SQL queries, and config templates with JSON import/export. |
| **🔔 Activity & Notifications** | Unified, filterable timeline of AI tasks, builds, tests, integrations, automations, and project events. |
| **🎓 Learning Centre** | 5-minute getting-started guide, practical lessons (Git, APIs, Databases, Terminal, Debugging), progress tracking, and a searchable developer glossary. |
| **⚙️ Settings** | Theme, Beginner/Advanced mode, default terminal, tool executable paths, and security confirmation toggles. |

---

## 🔌 Supported Integrations

<details>
<summary><strong>View all 23 supported tools, runtimes, terminals, and databases</strong></summary>

<br />

| Category | Supported Integrations |
| :--- | :--- |
| **Development Tools** | Visual Studio Code, OpenCode, Git, GitHub CLI (`gh`), Docker, WSL |
| **Terminal Ecosystem** | PowerShell, Command Prompt (`cmd`), Git Bash, WSL Terminals |
| **JavaScript Ecosystem** | Node.js, npm, pnpm, Yarn |
| **Python Ecosystem** | Python, pip, uv |
| **Database Engines** | SQLite (built-in `sql.js`), PostgreSQL (`pg`), MySQL (`mysql2`) |
| **Other Tools** | Bruno, Postman, Figma Desktop, OpenSSH Client |

</details>

---

## 🛡️ Security & Architecture

DevOS is engineered with defense-in-depth from the ground up:

- **Electron Hardening:** `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, strict navigation guards, and Content Security Policy (CSP) headers.
- **Validated IPC:** Every IPC channel between renderer and main process is schema-validated with `zod`.
- **OS-Backed Credential Vault:** API keys and database passwords are encrypted via Electron `safeStorage` (Windows DPAPI) and never exposed to renderer logs.
- **SSRF Protection:** API Universe blocks private/loopback IP ranges (`127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `::1`, `.local`, `.internal`), enforces request timeouts, caps response sizes, and prompts before external requests.
- **Path Traversal Prevention:** All project file reads/writes are constrained inside the project root via `safeResolveInside`.
- **Confirmation Guards:** Destructive SQL (`DROP`, `DELETE`, `UPDATE`, `ALTER`, `TRUNCATE`), AI file changes, and external API calls require explicit user confirmation.
- **Secret-Redacted Logging:** Structured JSON logs automatically redact tokens, passwords, and API keys.

### Tech Stack

- **Desktop Shell:** Electron 33
- **Frontend:** React 18, TypeScript 5.6, Vite 5, Lucide Icons
- **Backend / Services:** Node.js, `zod`, `pg`, `mysql2`
- **Persistence:** SQLite via `sql.js` (WebAssembly, zero native compiler dependency)
- **Packaging:** `electron-builder` (NSIS Installer + Portable `.exe`)

---

## 📦 Build & Installation

### Option 1: Windows Installer / Portable
1. Run **`DevOS-Setup.exe`** (NSIS installer with Start Menu & Desktop shortcuts, custom install path, and clean uninstaller) or **`DevOS-Portable.exe`**.
2. User data is stored safely in `%APPDATA%\DevOS\devos.sqlite` and preserved across updates.

### Option 2: Build from Source (Windows)

```powershell
# 1. Clone the repository
git clone https://github.com/sudorootvector/devos.git
cd devos

# 2. Install dependencies
npm install

# 3. Type-check both renderer and main process
npm run typecheck

# 4. Build production bundles
npm run build

# 5. Run automated tests
npm test

# 6. Launch DevOS locally
npm start

# 7. Package Windows installers (outputs to release/)
npm run dist:win
```

---

## ✅ Automated Testing

Run `npm test` to execute the built-in test suite (`tests/devos.test.mjs`):
- Verifies production renderer (`dist/`) and main process (`dist-electron/`) artifacts
- Tests SQLite initialization, schema migrations, and disk persistence
- Tests `safeResolveInside` path-traversal protection
- Tests destructive SQL detection and plain-English SQL explanations
- Tests built-in API catalog integrity and CSV export escaping

---

## ⚠️ Known Limitations

- **OpenCode AI:** Live AI code generation requires installing the OpenCode CLI (`npm install -g opencode-ai`) and authenticating (`opencode auth login`). When absent, DevOS clearly reports it as unavailable and provides local project-inspection summaries.
- **Remote Deployments & Databases:** Remote Docker/GitHub Actions workflows and external PostgreSQL/MySQL servers require reachable hosts and valid credentials; unverified remote deployments are honestly marked `unverified`.
- **Code Signing:** Local unsigned Windows builds may show a Windows SmartScreen prompt on first launch until signed with a code-signing certificate.

---

## 📄 License

Distributed under the **MIT License**. See [package.json](package.json) for details.

<div align="center">
  <img src="assets/footer-wave.svg" alt="DevOS Animated Footer" width="100%" />
</div>
