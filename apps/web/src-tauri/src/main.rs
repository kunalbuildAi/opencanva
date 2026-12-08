fn main() {
  std::panic::set_hook(Box::new(|info| {
    let msg = format!("PANIC: {}\nBacktrace:\n{:?}", info, std::backtrace::Backtrace::capture());
    let _ = std::fs::write("C:\\Users\\ks209\\Downloads\\pixza final\\scratch\\panic.txt", msg);
  }));

  // Assign a dedicated WebView2 user data folder so it never collides with other Edge/WebView2 instances
  if let Some(local_app_data) = std::env::var_os("LOCALAPPDATA") {
    let base_dir = std::path::PathBuf::from(local_app_data).join("PixzaSuite");
    let mut webview_dir = base_dir.join("webview_profile");
    let lockfile = webview_dir.join("EBWebView").join("lockfile");

    // Check if the primary profile lockfile is locked by another running instance
    if lockfile.exists() {
      // Try to open with write access to test if it's actively locked
      if std::fs::OpenOptions::new().write(true).open(&lockfile).is_err() {
        // Actively locked by another process: use an isolated profile so this instance opens cleanly
        let pid = std::process::id();
        webview_dir = base_dir.join(format!("webview_profile_{}", pid));
      } else {
        // Stale lock from an earlier run: safely clean it up
        let _ = std::fs::remove_file(&lockfile);
      }
    }

    let _ = std::fs::create_dir_all(&webview_dir);
    unsafe {
      std::env::set_var("WEBVIEW2_USER_DATA_FOLDER", webview_dir);
    }
  }

  println!("Starting app_lib::run()...");
  app_lib::run();
  println!("app_lib::run() returned!");
}
