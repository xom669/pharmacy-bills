# Windows Code Signing Guide

Pharmacy Bills uses two separate signing mechanisms:

1. **Tauri Updater Signing** (already active): Signs updater artifacts (`.msi.sig` and `latest.json`) using `TAURI_SIGNING_PRIVATE_KEY` so the app verifies update authenticity.
2. **Windows Authenticode Code Signing** (optional until you obtain a certificate): Signs `pharmacy_bills.exe` and `Pharmacy Bills_<ver>_x64_en-US.msi` so Windows SmartScreen recognizes your publisher identity.

---

## How Optional Signing Is Configured

`apps/web/src-tauri/tauri.conf.json` defines `bundle.windows.digestAlgorithm` (`sha256`), `timestampUrl` (`http://timestamp.digicert.com`), `tsp` (`true`), and a conditional `signCommand` wrapper at `scripts/windows-sign.mjs`.

- **When no signing environment variables are set**, local builds (`npm run tauri:build` or `scripts/build-windows-installer.ps1`) and CI builds succeed **unsigned**.
- **When signing environment variables are set**, both the `.exe` and `.msi` are signed automatically.

---

## Option A: Local / Hardware-Token Certificate (`WINDOWS_CERT_THUMBPRINT`)

Prerequisites:
- Windows 10 or Windows 11 SDK (`signtool.exe` installed, or on `PATH`).
- Your code-signing certificate imported into the Windows Certificate Store (`Cert:\CurrentUser\My`), or accessible via hardware token.

1. Find your certificate's SHA-1 thumbprint:
   ```powershell
   Get-ChildItem Cert:\CurrentUser\My -CodeSigningCert | Format-Table Subject, Thumbprint, NotAfter
   ```
2. Build a signed release locally:
   ```powershell
   $env:WINDOWS_CERT_THUMBPRINT = "YOUR_40_CHAR_SHA1_THUMBPRINT"
   $env:WINDOWS_TIMESTAMP_URL   = "http://timestamp.digicert.com" # optional override
   $env:WINDOWS_DIGEST_ALGO     = "sha256"                       # optional override
   $env:WINDOWS_TSP             = "true"                         # RFC 3161 (/tr + /td)
   .\scripts\build-windows-installer.ps1
   ```
3. Verify the signature:
   ```powershell
   Get-AuthenticodeSignature "apps\web\src-tauri\target\release\pharmacy_bills.exe"
   Get-AuthenticodeSignature "apps\web\src-tauri\target\release\bundle\msi\Pharmacy Bills_1.0.2_x64_en-US.msi"
   ```

---

## Option B: Cloud Signing Service (`WINDOWS_SIGN_COMMAND`)

For cloud signing services such as **Azure Trusted Signing**, **SSL.com eSigner**, or **SignPath** (recommended for GitHub Actions because no USB token is needed):

Set `WINDOWS_SIGN_COMMAND` with `%1` as the placeholder for the file to sign:

```powershell
# Example pattern (replace tool & arguments with your provider's CLI)
$env:WINDOWS_SIGN_COMMAND = 'TrustedSigningCli.exe sign --endpoint https://... --account ... --profile ... --file %1'
.\scripts\build-windows-installer.ps1
```

---

## Enabling Signing in GitHub Actions

In your GitHub repository (**Settings → Secrets and variables → Actions**), add:

- Required for auto-updater releases:
  - `TAURI_SIGNING_PRIVATE_KEY` (contents of `.tauri-updater.key`)
  - `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` (empty string if created without password, or your passphrase)
- Optional for Windows Authenticode signing:
  - `WINDOWS_SIGN_COMMAND` (for cloud signing in CI), **or** `WINDOWS_CERT_THUMBPRINT` (if using a self-hosted runner with a certificate installed)
  - Optional overrides: `WINDOWS_TIMESTAMP_URL`, `WINDOWS_DIGEST_ALGO`, `WINDOWS_TSP`
