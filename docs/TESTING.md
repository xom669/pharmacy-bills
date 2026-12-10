# Testing & Clean-Machine Installation Checklist

## WebView2 Install Mode Decision & Size Trade-Off

`apps/web/src-tauri/tauri.conf.json` sets:

```json
"webviewInstallMode": {
  "type": "embedBootstrapper",
  "silent": true
}
```

### Size & Offline Trade-Off

| Mode | Installer Size Impact | Clean-Machine Behaviour |
| --- | --- | --- |
| `downloadBootstrapper` (Tauri default) | Minimal (~0 MB) | Downloads the WebView2 bootstrapper from Microsoft during MSI install, then downloads WebView2 runtime. Fails if Microsoft CDN is blocked or offline. |
| **`embedBootstrapper` (Chosen default)** | **+~1.8 MB** | Embeds the WebView2 bootstrapper directly inside the `.msi` and runs silently. Keeps the MSI and GitHub auto-updates small (~8–10 MB) while eliminating the bootstrapper download step. Needs internet during *initial* install only on older Windows 10 machines that lack WebView2 (Windows 11 includes WebView2 out of the box). Once installed, Pharmacy Bills runs 100% offline. |
| `offlineInstaller` | **+~127 MB** | Embeds the full standalone WebView2 runtime (~135+ MB total MSI). Works on completely air-gapped Windows 10 machines with zero internet during initial setup, at the cost of ~127 MB larger MSI downloads on every auto-update. |

> **Air-gapped PC override:** If you need a one-off fully offline installer for a shop PC with zero internet even during initial setup, override `webviewInstallMode` at build time without changing `tauri.conf.json`:
> ```powershell
> npm run tauri:build -- --config '{"bundle":{"windows":{"webviewInstallMode":{"type":"offlineInstaller","silent":true}}}}'
> ```

---

## Clean Windows 10 & Windows 11 VM Test Checklist

Run this checklist before publishing a release tag (especially after installer, updater, or data-layer changes):

### 1. Prepare Clean VMs (No Pre-installed WebView2)
- [ ] **Windows 10 VM** (fresh snapshot, verify **Microsoft Edge WebView2 Runtime** is NOT listed in *Settings → Apps → Installed apps* and `HKLM\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}` does not exist).
- [ ] **Windows 11 VM** (fresh snapshot; optionally uninstall/test on a clean user profile if testing WebView2 repair/bootstrap).
- [ ] Confirm no dev tools (Node, Rust, Vite) are installed on the VM.

### 2. Fresh Install Verification
- [ ] Copy `Pharmacy Bills_<version>_x64_en-US.msi` to the VM and run it.
- [ ] Verify the WebView2 bootstrapper installs silently without manual prompts.
- [ ] Launch **Pharmacy Bills** from Start Menu / Desktop shortcut.
- [ ] Confirm login screen loads, fonts render cleanly (`Inter` and `JetBrains Mono`), and sign in with default `0000` / `0000`.
- [ ] Open **Settings → Hardware & About** and verify the About section displays the exact MSI version (no stale `1.0.0` or hardcoded build date).

### 3. Offline POS & Backup Verification
- [ ] Disconnect the VM's network adapter (100% offline).
- [ ] Restart Pharmacy Bills and confirm it launches cleanly with zero network errors.
- [ ] Add a test product, batch, and create an invoice; verify print preview (80 mm thermal, A5, A4) renders cleanly.
- [ ] Go to **Settings → Backup, Scanner & Sync → Export Full Backup (.json)** and save a backup file via the native Windows Save dialog.
- [ ] Verify the `.json` file exists and contains `items`, `batches`, `invoices`, and `settings`.

### 4. In-Place Upgrade & Auto-Updater Verification (v1.0.1 → v1.0.2+)
- [ ] On a VM with the **previous** release installed and sample/real invoices present, **do not uninstall**.
- [ ] Either run the new `.msi` directly OR trigger **Settings → Check for Updates** against a published/test release.
- [ ] Verify the UI shows checking / installing / up-to-date / failure states clearly.
- [ ] After upgrade relaunch, confirm all previous products, stock quantities, invoices, and settings are intact.
- [ ] Test **Import Backup (.json)** via the native Open dialog and confirm it restores cleanly.
