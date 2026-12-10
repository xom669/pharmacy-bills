import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const targetPath = process.argv[2];
if (!targetPath) {
  console.error('[sign] Missing target file path argument.');
  process.exit(1);
}

const customSignCmd = (process.env.WINDOWS_SIGN_COMMAND || '').trim();
const pfxBase64 = (process.env.WINDOWS_PFX_BASE64 || '').trim();
const pfxPassword = process.env.WINDOWS_PFX_PASSWORD || '';
const thumbprint = (process.env.WINDOWS_CERT_THUMBPRINT || '').trim();
const digestAlgo = (process.env.WINDOWS_DIGEST_ALGO || 'sha256').trim();
const timestampUrl = (process.env.WINDOWS_TIMESTAMP_URL || 'http://timestamp.digicert.com').trim();
const useTsp = (process.env.WINDOWS_TSP || 'true').trim().toLowerCase() !== 'false';

function findSignTool() {
  const fromPath = spawnSync('where.exe', ['signtool.exe'], { encoding: 'utf8' });
  if (fromPath.status === 0 && fromPath.stdout.trim()) {
    return fromPath.stdout.trim().split(/\r?\n/)[0].trim();
  }

  const kitsBase = 'C:\\Program Files (x86)\\Windows Kits\\10\\bin';
  if (fs.existsSync(kitsBase)) {
    const versions = fs
      .readdirSync(kitsBase, { withFileTypes: true })
      .filter((d) => d.isDirectory() && /^10\./.test(d.name))
      .map((d) => d.name)
      .sort()
      .reverse();
    for (const ver of versions) {
      const candidate = path.join(kitsBase, ver, 'x64', 'signtool.exe');
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
  }
  return null;
}

if (customSignCmd) {
  const quotedTarget = `"${targetPath}"`;
  const finalCmd = customSignCmd.includes('%1')
    ? customSignCmd.replaceAll('%1', quotedTarget)
    : `${customSignCmd} ${quotedTarget}`;
  console.log(`[sign] Running custom sign command for ${path.basename(targetPath)}...`);
  const res = spawnSync(finalCmd, { shell: true, stdio: 'inherit' });
  process.exit(res.status ?? 1);
}

if (pfxBase64) {
  const signtool = findSignTool();
  if (!signtool) {
    console.error(
      '[sign] WINDOWS_PFX_BASE64 is set, but signtool.exe was not found. Install Windows 10/11 SDK.'
    );
    process.exit(1);
  }
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pb-sign-'));
  const pfxPath = path.join(tmpDir, 'cert.pfx');
  try {
    fs.writeFileSync(pfxPath, Buffer.from(pfxBase64, 'base64'));
    const args = ['sign', '/fd', digestAlgo, '/f', pfxPath];
    if (pfxPassword) {
      args.push('/p', pfxPassword);
    }
    if (timestampUrl) {
      if (useTsp) {
        args.push('/tr', timestampUrl, '/td', digestAlgo);
      } else {
        args.push('/t', timestampUrl);
      }
    }
    args.push(targetPath);

    console.log(`[sign] Signing ${path.basename(targetPath)} with PFX certificate...`);
    const res = spawnSync(signtool, args, { stdio: 'inherit' });
    process.exit(res.status ?? 1);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

if (thumbprint) {
  const signtool = findSignTool();
  if (!signtool) {
    console.error(
      '[sign] WINDOWS_CERT_THUMBPRINT is set, but signtool.exe was not found. Install Windows 10/11 SDK.'
    );
    process.exit(1);
  }
  const args = ['sign', '/fd', digestAlgo, '/sha1', thumbprint];
  if (timestampUrl) {
    if (useTsp) {
      args.push('/tr', timestampUrl, '/td', digestAlgo);
    } else {
      args.push('/t', timestampUrl);
    }
  }
  args.push(targetPath);

  console.log(`[sign] Signing ${path.basename(targetPath)} with certificate ${thumbprint}...`);
  const res = spawnSync(signtool, args, { stdio: 'inherit' });
  process.exit(res.status ?? 1);
}

console.log(
  `[sign] No WINDOWS_CERT_THUMBPRINT or WINDOWS_SIGN_COMMAND set; skipping Authenticode signing for ${path.basename(targetPath)}.`
);
process.exit(0);
