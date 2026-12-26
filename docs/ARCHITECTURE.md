# Nuskha project architecture

This guide maps the repository by responsibility and shows how a request moves through the app.
It is based on the source tree; generated build output and installed dependencies are identified
separately so they are not confused with editable source.

The Mermaid diagrams are also available as standalone source files:
[folder map](./folder-map.mmd) and [runtime flow](./runtime-flow.mmd).

## 1. Repository and source map

```mermaid
mindmap
  root((Nuskha repository))
    src/ (application source)
      app/ (Next.js routes and global styles)
        page.tsx (OPD workspace: patient search, history, consultation)
        medicines/page.tsx (medicine and symptom reference route)
        register/page.tsx (daily register and activity route)
        review/history-card/page.tsx (history-card design review page)
        layout.tsx (metadata, global CSS, AppShell)
        globals.css (Tailwind entry and app design tokens)
        api/ (server-side HTTP endpoints)
          patients/route.ts (list and create patients)
          patients/[id]/route.ts (get, update, archive patient)
          patients/[id]/visits/route.ts (save consultation visit)
          patients/[id]/settle-dues/route.ts (settle patient balance)
          visits/route.ts (list visits by date range)
          remedies/route.ts (remedy list for the medicine search)
          medicines/ (Boericke: medicine list, text search, one medicine's page and its strongest symptoms)
          symptoms/ (Kent: body parts, symptoms, search and their medicines)
          settings/route.ts (read, update, reset clinic settings)
          migrate-local/route.ts (import browser-stored legacy data)
          health/route.ts (server and database readiness check)
      components/ (reusable UI, grouped by feature)
        layout/ (AppShell.tsx: providers, header, global drawers/modals; Header.tsx)
        patients/ (search and registration bar, new-patient and edit popups, edit/delete actions, shared form fields)
        history/ (HistoryTimelineRail.tsx and VisitCard.tsx: every past visit in full)
        opd/ (consultation composer, prescription row, reaction and duration selectors)
        medicines/ (read-only Medicines tab; not connected to the open patient)
        register/ (DailyRegisterView.tsx: daily activity/register display)
        settings/ (SettingsModal.tsx)
        ui/ (shared loader and clinical UI primitives)
          clinical/ (outcome icons, visit actions menu, exports)
          modal/ (popup shell, fields, buttons and confirm dialog used by every popup)
      context/ (shared client state and feature operations)
        PatientsContext.tsx (patient selection, list, registration, consultation operations)
        SettingsContext.tsx (clinic settings, device preferences)
        ConsultationDraftsContext.tsx (unsaved consultations per patient, kept in memory)
      hooks/ (stateful reusable client behavior)
        usePatients.ts (fetching, saving, optimistic state, search and refresh)
        useRemedies.ts (loads the remedy list once for the medicine search)
        useReference.ts (reads and keeps book data for the Medicines tab)
        useMedicineSearch.ts (finds medicines by name, then by Boericke's text)
        useSettled.ts (waits until typing stops)
        useConsultationForm.ts (consultation/prescription form state)
        useKeyboardShortcuts.ts (global keyboard shortcuts)
        useOpdKeyboardNavigation.ts (OPD focus/navigation shortcuts)
        useBodyScrollLock.ts (prevent background scrolling behind overlays)
        usePresence.ts (mounted/exiting state for transitions)
      services/ (server-side business/data operations)
        patient.service.ts (patient, visit, prescription, fee SQL operations)
        settings.service.ts (clinic settings SQL operations)
        remedy.service.ts (remedy list, and linking prescriptions to it by name)
        medicine.service.ts (read-only queries on the reference books)
        books.ts (reads the books once and keeps them in memory for searching)
        migrate.service.ts (transactional local-data import)
      db/ (MS SQL Server access and schema lifecycle)
        pool.ts (shared SQL Server connection pool)
        loadEnv.ts (load local environment configuration)
        migrate.ts (apply versioned SQL migrations)
        seed.ts (seed database reference/default data)
        backup.ts (database backup command)
        loadBooks.ts (fill the book tables; see BOOKS.md)
        migrations/ (001 clinic tables, 002 remedy reference list, 003 book tables in the ref schema, 007 links between symptoms)
      lib/ (cross-cutting application helpers)
        api/response.ts (standard JSON responses and API error handling)
        validations/schemas.ts (Zod request and migration payload schemas)
        clinicDate.ts (clinic timezone and date conversion helpers)
        migrateLocalClient.ts (one-time browser-storage migration client)
        motion.ts (shared motion configuration)
      config/clinic.config.ts (default clinic configuration)
      constants/ (clinical vocabulary, demographics, fixed labels)
      data/ (sample/mock patients and data for development/design)
      types/index.ts (shared TypeScript domain types)
      utils/ (demographic helpers, formatting, printing, sound)
    desktop/ (Electron desktop wrapper)
      main.ts (window, setup, server process, tray/menu, IPC, backups)
      preload.ts (restricted nuskhaDesktop API exposed to setup UI)
      dbTools.ts (DB config, connection test, update and backup helpers)
      databaseUpdate.ts (applies pending migrations safely; shared with db:migrate)
      setup.html (first-run database connection/setup screen)
      prepare-standalone.mjs (stage Next standalone runtime for Electron)
      tsconfig.json (Electron TypeScript build configuration)
      icon.ico (Windows application icon)
      dist/ (compiled Electron JavaScript; generated from desktop TypeScript)
    public/ (static assets served by Next.js)
      logos/ (web app logos)
      manifest.json and icon files (PWA/browser identity assets)
    brand-kit/ (source brand assets and visual standards)
      DESIGN.md (brand and interface design guidance)
      logos/ (logo exports grouped into SVG, PNG, and PDF)
      tokens/ (brand token materials)
      web/ (favicon, touch icon, social preview assets)
    docs/ (product, design, data references, and this architecture guide)
      PRODUCT.md (product goals and UX constraints)
      Nuskha-Pitch.md (project pitch)
      Notes.txt and proposal PDF (project notes/proposal)
      CSV/XLSX and Punjab Health Statistics/ (reference/import data)
    scripts/ (developer and release utilities)
      check-vocab.ts (check vocabulary registry usage)
      desktop-update.mjs (version/build/install update workflow)
    backups/ (local database backup files; data, not source)
    .impeccable/ (UI review screenshots and design-session artifacts)
    Root configuration and project files
      package.json (scripts and runtime/development dependencies)
      package-lock.json (locked npm dependency tree)
      next.config.ts (standalone output and Next configuration)
      tsconfig.json (application TypeScript settings and path aliases)
      eslint.config.mjs (lint rules)
      electron-builder.yml (Windows installer packaging rules)
      .env.example (safe template for SQL connection variables)
      .env.local (machine-local settings; do not share or commit)
      README.md (setup, development, desktop build and runtime instructions)
      AGENTS.md (repository-specific agent guidance)
      .gitignore and next-env.d.ts (ignore rules and generated Next types)
    Generated or installed; normally do not edit
      node_modules/ (installed npm packages)
      .next/ (Next.js build and standalone output)
      dist-desktop/ (Windows installer, portable executable, unpacked build)
      tsconfig.tsbuildinfo (incremental TypeScript compiler cache)
```

## 2. Layered request and runtime flow

```mermaid
flowchart TB
  clinician["Clinician"]

  subgraph UI["1. Interface and routes"]
    rootLayout["src/app/layout.tsx<br/>metadata + global styles + AppShell"]
    shell["src/components/layout/AppShell.tsx<br/>header + providers + global overlays"]
    opd["src/app/page.tsx<br/>OPD: search / history / consultation"]
    register["src/app/register/page.tsx<br/>daily register"]
    features["src/components/**<br/>feature views, forms and reusable UI"]
  end

  subgraph State["2. Client state and behavior"]
    contexts["src/context/*Context.tsx<br/>shared patient and settings state"]
    hooks["src/hooks/*<br/>data loading, forms, keyboard and overlay behavior"]
    clientHelpers["src/lib/migrateLocalClient.ts<br/>one-time legacy browser data import"]
  end

  subgraph Http["3. Next.js server API"]
    endpoints["src/app/api/**/route.ts<br/>parse requests, validate, return JSON"]
    schemas["src/lib/validations/schemas.ts<br/>Zod request validation"]
    apiErrors["src/lib/api/response.ts<br/>consistent responses and errors"]
  end

  subgraph Domain["4. Business and persistence services"]
    patientService["src/services/patient.service.ts<br/>patient, visit, prescription, fee rules"]
    settingsService["src/services/settings.service.ts<br/>clinic settings"]
    migrationService["src/services/migrate.service.ts<br/>legacy data import transaction"]
    pool["src/db/pool.ts<br/>shared mssql connection pool"]
  end

  subgraph Database["5. Local clinic database"]
    sqlServer["MS SQL Server: NuskhaDB"]
    schema["src/db/migrations/*.sql<br/>tables, constraints, sequences, indexes"]
    dbScripts["src/db/migrate.ts / seed.ts / backup.ts<br/>developer database tasks"]
  end

  subgraph Desktop["6. Windows desktop runtime and packaging"]
    electron["desktop/main.ts<br/>Electron window, setup, server, tray, IPC"]
    preload["desktop/preload.ts<br/>limited setup-screen bridge"]
    dbTools["desktop/dbTools.ts<br/>connection test, migrations, backups"]
    nextRuntime["Next.js standalone server<br/>127.0.0.1 on an available port"]
    appData["%APPDATA%/nuskha<br/>config.json, backups/, server.log"]
    build["npm scripts + desktop/prepare-standalone.mjs"]
    installer["electron-builder.yml -> dist-desktop/<br/>NSIS installer and portable .exe"]
  end

  clinician --> rootLayout
  rootLayout --> shell
  shell --> opd
  shell --> register
  opd --> features
  register --> features
  features --> contexts
  contexts --> hooks
  hooks --> clientHelpers
  hooks -->|"fetch /api/*"| endpoints
  endpoints --> schemas
  endpoints --> apiErrors
  endpoints --> patientService
  endpoints --> settingsService
  endpoints --> migrationService
  patientService --> pool
  settingsService --> pool
  migrationService --> pool
  pool --> sqlServer
  schema -. "schema applied to" .-> sqlServer
  dbScripts --> schema
  dbScripts --> pool

  electron --> preload
  electron -->|"starts and monitors"| nextRuntime
  nextRuntime --> rootLayout
  nextRuntime -->|"same server-side data path"| pool
  electron --> dbTools
  dbTools --> sqlServer
  electron --> appData
  build --> nextRuntime
  build --> installer
  installer -. "ships Electron + standalone app + migrations" .-> electron
```

## 3. How to read the main flows

- **Normal OPD read/write:** the page and feature components use shared providers/hooks. Those call
  `/api/*`; route handlers validate input and call services; services use the shared SQL pool.
- **Database ownership:** patient records, visits, prescriptions, clinic settings, dosage macros,
  and counters live in SQL Server. `src/db/migrations/` defines the schema; `src/db/` contains
  scripts for migration, seeding, and backups.
- **Legacy migration:** the browser migration helper sends old local data to
  `/api/migrate-local`; the route validates it and `migrate.service.ts` imports it transactionally.
- **Desktop startup:** Electron reads the first-run DB config from `%APPDATA%\nuskha`, can test the
  connection, then backs up and applies any pending migrations through its DB tools before it starts the packaged Next standalone
  server on loopback. The app UI then uses the same Next API and SQL service path as web mode.
- **Build versus source:** edit `src/` and `desktop/*.ts`; `desktop/dist/`, `.next/`, and
  `dist-desktop/` are build products. `node_modules/` is installed dependency code.
- **Secrets and local data:** `.env.local`, runtime `config.json`, database backups, and clinic
  records are machine-local/private. `.env.example` is the template intended for sharing.
