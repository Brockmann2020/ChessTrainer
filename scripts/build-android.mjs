import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
if (!/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/.test(version)) throw Error('Ungültige Paketversion.');
const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
if (!sdk || !existsSync(path.join(sdk, 'platforms', 'android-36'))) {
  throw Error('Android SDK 36 fehlt. Android Studio installieren und ANDROID_HOME setzen, oder den GitHub-Workflow „Android APK“ verwenden.');
}
const java = process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin', process.platform === 'win32' ? 'java.exe' : 'java') : 'java';
const result = spawnSync(java, ['-version'], { encoding: 'utf8' });
const major = Number(`${result.stderr ?? ''}${result.stdout ?? ''}`.match(/version "(\d+)/)?.[1]);
if (result.error || major < 21 || !major) throw Error('Java JDK 21 oder neuer benötigt (JAVA_HOME setzen).');
function run(command, args, cwd = root) {
  const windows = process.platform === 'win32';
  // All command arguments are internal constants or strictly validated versions/numbers.
  const child = windows
    ? spawnSync(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', `${command} ${args.join(' ')}`], { cwd, stdio: 'inherit' })
    : spawnSync(command, args, { cwd, stdio: 'inherit' });
  if (child.error || child.status !== 0) throw Error(`${command} fehlgeschlagen (${child.status ?? child.error?.message}).`);
}
run('npm', ['run', 'build']);
run('npx', ['--no-install', 'cap', 'sync', 'android']);
// Minutes since 2020: increasing across releases, below Android's 2.1 billion limit.
const code = Math.floor((Date.now() - Date.UTC(2020, 0, 1)) / 60000);
if (!Number.isSafeInteger(code) || code < 1 || code > 2100000000) throw Error('Ungültige Buildzeit.');
run(process.platform === 'win32' ? 'gradlew.bat' : 'sh', process.platform === 'win32'
  ? ['--no-daemon', 'assembleDebug', `-PappVersionName=${version}`, `-PappVersionCode=${code}`]
  : ['gradlew', '--no-daemon', 'assembleDebug', `-PappVersionName=${version}`, `-PappVersionCode=${code}`], path.join(root, 'android'));
mkdirSync('artifacts', { recursive: true });
const output = `artifacts/ChessTrainer-${version}-demo.apk`;
copyFileSync('android/app/build/outputs/apk/debug/app-debug.apk', output);
writeFileSync(`${output}.sha256`, `${createHash('sha256').update(readFileSync(output)).digest('hex')}  ${path.basename(output)}\n`);
console.log(`\nAPK fertig: ${path.resolve(output)}`);
