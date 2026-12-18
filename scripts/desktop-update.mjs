/**
 * Installs the freshly built NSIS installer over the existing desktop app.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const installer = join(root, 'dist-desktop', `Nuskha-Setup-${version}.exe`);

if (!existsSync(installer)) {
  console.error(`[desktop:install] Missing ${installer}. Run "npm run desktop:dist" first.`);
  process.exit(1);
}

const running = spawnSync('tasklist', ['/FI', 'IMAGENAME eq Nuskha.exe'], {
  encoding: 'utf8',
  windowsHide: true,
});
if (running.status === 0 && /Nuskha\.exe/i.test(running.stdout)) {
  console.error(
    '[desktop:install] Nuskha is still running. Close it (including the tray icon) and try again.'
  );
  process.exit(1);
}

console.log(`[desktop:install] Installing Nuskha ${version}...`);
const result = spawnSync(installer, ['/S'], { stdio: 'inherit', windowsHide: true });
if (result.error) {
  console.error(`[desktop:install] Could not start the installer: ${result.error.message}`);
  process.exit(1);
}
if (result.status !== 0) {
  console.error(`[desktop:install] Installer failed with exit code ${result.status}.`);
  process.exit(result.status ?? 1);
}

const installed = join(process.env.LOCALAPPDATA ?? '', 'Programs', 'Nuskha', 'Nuskha.exe');
if (existsSync(installed)) {
  console.log(
    `[desktop:install] Updated ${installed} (${statSync(installed).mtime.toISOString()}).`
  );
} else {
  console.warn(`[desktop:install] Installer succeeded but ${installed} was not found.`);
}
