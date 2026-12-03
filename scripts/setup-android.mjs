import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const run = (args) => {
  const result = spawnSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', args, { stdio: 'inherit', shell: process.platform === 'win32' });
  if (result.status !== 0) process.exit(result.status ?? 1);
};
if (!existsSync('node_modules/@capacitor/cli')) {
  console.error('Install project dependencies first: npm install');
  process.exit(1);
}
if (!existsSync('android')) run(['cap', 'add', 'android']);
run(['cap', 'sync', 'android']);
console.log('Android platform generated and synchronized. Add android/app/google-services.json and configure Firebase Android SHA-1/SHA-256 fingerprints before testing Google sign-in.');
