mod billing;

use serde::Serialize;
use billing::{compute_totals_paise, RustInvoiceTotals, RustLineInput};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppInfo {
    pub name: String,
    pub version: String,
    pub author: &'static str,
    pub runtime: &'static str,
}

#[tauri::command]
fn get_app_info(app: tauri::AppHandle) -> AppInfo {
    let info = app.package_info();
    AppInfo {
        name: info.name.clone(),
        version: info.version.to_string(),
        author: "Dipanjan Baidya",
        runtime: "Tauri v2 (Rust)",
    }
}

#[tauri::command]
fn compute_invoice_rust(lines: Vec<RustLineInput>) -> RustInvoiceTotals {
    compute_totals_paise(&lines)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![get_app_info, compute_invoice_rust])
        .run(tauri::generate_context!())
        .expect("error while running Pharmacy Bills");
}
