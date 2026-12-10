import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tauriConfPath = path.join(rootDir, 'apps', 'web', 'src-tauri', 'tauri.conf.json');
const tauriConf = JSON.parse(fs.readFileSync(tauriConfPath, 'utf8'));
const version = String(tauriConf.version || '').trim();

if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version)) {
  throw new Error(`Invalid version in tauri.conf.json: "${version}"`);
}

const packageJsonPaths = [
  path.join(rootDir, 'package.json'),
  path.join(rootDir, 'apps', 'web', 'package.json'),
  path.join(rootDir, 'apps', 'api', 'package.json'),
  path.join(rootDir, 'packages', 'shared', 'package.json'),
];

for (const pkgPath of packageJsonPaths) {
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  if (pkg.version !== version) {
    pkg.version = version;
    fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');
  }
}

const cargoTomlPath = path.join(rootDir, 'apps', 'web', 'src-tauri', 'Cargo.toml');
const cargoToml = fs.readFileSync(cargoTomlPath, 'utf8');
const updatedCargoToml = cargoToml.replace(
  /^(version\s*=\s*")[^"]+(")/m,
  `$1${version}$2`
);
if (updatedCargoToml !== cargoToml) {
  fs.writeFileSync(cargoTomlPath, updatedCargoToml, 'utf8');
}

console.log(`Synced version ${version} from tauri.conf.json`);
