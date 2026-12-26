# Nuskha — Homoeopathic Clinic Workspace

Nuskha is a local-first Next.js clinic workspace backed by MS SQL Server (`NuskhaDB`). It can be
run in a browser during development or packaged as a self-contained Windows Electron desktop app.

Made by [HMSaeed](https://hmsaeed.com). Website: [nuskha.hmsaeed.com](https://nuskha.hmsaeed.com).

The software's identity (name, maker, links, copyright) is set in `desktop/product.ts`. A clinic's
own name and details are separate and are edited in Settings > Clinic Profile.

## Local development

1. Copy `.env.example` to `.env.local` and set the SQL Server credentials.
2. Install dependencies: `npm install`
3. Apply the schema: `npm run db:migrate`
4. Start the app: `npm run dev`

Open `http://localhost:3000`.

## Architecture

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for a layered Mermaid diagram of the project
folders, responsibilities, request/data flow, and Windows desktop runtime.

Useful database scripts:

- `npm run db:migrate` — apply `src/db/migrations/*.sql`
- `npm run db:seed` — seed local reference data
- `npm run db:books` — load the text for the Medicines tab (see [docs/BOOKS.md](docs/BOOKS.md))
- `npm run db:backup` — create a `.bak` file in the configured backup directory

## Windows desktop app

The desktop wrapper runs the Next.js standalone server inside Electron on `127.0.0.1` and talks
directly to the local SQL Server — no cloud service is required.

```bash
npm run dev:desktop    # live development: Next.js dev server + Electron, no production build
npm run desktop:dev    # build, then launch Electron in local mode
npm run desktop:build  # build Next.js standalone + Electron main process
npm run desktop:dist   # build and produce Windows installer + portable exe (does not install)
```

### One-command update (recommended)

```bash
npm run desktop:update  # bump patch version, rebuild, and install over the existing installation
```

`desktop:update` increments the version in `package.json` (without creating a git commit or tag),
rebuilds the installer, and silently runs it. The installed app is replaced in place; settings and
backups in `%APPDATA%\nuskha` are preserved. Close Nuskha first — the script refuses to install
while the app is running.

If you have already built an installer and only need to install it again, use
`npm run desktop:install`.

Version bumps are available separately:

- `npm run version:patch` — `0.1.0` → `0.1.1` (used by `desktop:update`)
- `npm run version:minor` — `0.1.0` → `0.2.0`
- `npm run version:major` — `0.1.0` → `1.0.0`

Installer names follow the version, e.g. `Nuskha-Setup-0.1.1.exe`, so builds are easy to tell apart.

### Live desktop development

`npm run dev:desktop` compiles the Electron main process once, starts `next dev` on port 3000,
waits for it to respond, then opens Electron against `http://localhost:3000`. Closing the Electron
window also stops the dev server. No `next build`, standalone staging, or packaging is involved.

Database settings in this mode come from `.env.local` (the same as `npm run dev`), not the first-run
Electron setup screen. Changes under `src/` — components, Tailwind/CSS, API routes — appear
immediately via Fast Refresh. Changes to `desktop/*.ts` or `.env.local` require stopping and
restarting `npm run dev:desktop`.

Production packaging is unaffected: packaged builds always use the standalone server and never
load a development URL.

Installers are written to `dist-desktop/`:

- `Nuskha-Setup-<version>.exe` — NSIS installer (Desktop and Start Menu shortcuts)
- `Nuskha-Portable-<version>.exe` — portable executable

### Runtime data

The installed app stores writable state under `%APPDATA%\nuskha`:

- `config.json` — SQL Server connection settings entered in the first-run setup screen
- `backups/` — clinic-visible `.bak` files
- `backup-settings.json` — the folder for second copies, if one is chosen
- `server.log` — standalone Next.js server output

Because the SQL Server service cannot write into a user profile, backups are first written to
`%PUBLIC%\Documents\NuskhaBackupStaging`, then copied into `backups/` by the desktop app.

### Daily backups

The desktop app makes one backup a day, named `<database>-daily-<time>.bak`, soon after it opens. It
keeps the last 14 of these and never deletes any other backup. *Clinic > Second Backup Folder* also
copies them to another place, such as a USB drive. If a backup or copy fails, the app shows a Windows
notification and tries again every hour. Backups are not encrypted.

### SQL Server settings

`scripts/sql-server-setup.sql` limits SQL Server's memory and stops the database log growing without
end. Run it once on each clinic computer, from the Windows account that installed SQL Server. Clinics should use the free
Express edition of SQL Server; the Developer edition is not licensed for real clinic work.

### Database updates

Every time the desktop app starts, it compares the database with the migrations it ships with. If
any are missing, it:

1. saves a backup named `<database>-before-update-<time>.bak` in `backups/` (skipped for an empty
   database),
2. applies all missing migrations in one transaction, so a failure leaves the database unchanged,
3. opens the workspace only once this has succeeded.

If the backup or update fails, the app explains why and offers to try again. It also refuses to open
a database that a newer version of Nuskha has already updated.

When writing a migration, add a new numbered file to `src/db/migrations/`. Never edit, rename or
delete one that has shipped, and use only statements SQL Server allows inside a transaction. In
development (`npm run dev` and `npm run dev:desktop`), run `npm run db:migrate` yourself; it applies
the same way but does not take a backup.

### Clinic shortcuts and menu

- `Ctrl+Enter` — save consultation and refocus patient search
- `Alt+R` — repeat previous prescription
- `Alt+A` — add medicine row
- `?` — shortcut sheet / settings
- `Esc` — dismiss drawers and modals
- `Ctrl+Shift+B` — back up the database from anywhere in the app

The **Clinic** menu and system tray also provide *Backup Database Now*, *Open Backups Folder*,
and *Database Connection Settings*.

## License

Nuskha is open source under the [GNU Affero General Public License v3.0](LICENSE). You may use, share
and change it. If you distribute a modified version, or let others use one over a network, you must
offer its source code under the same license.

Modified versions must credit Nuskha by HMSaeed and use a different name and logo. The exact terms
are in [NOTICE.md](NOTICE.md).
