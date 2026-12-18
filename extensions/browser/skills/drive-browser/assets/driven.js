// Runs before every page script. An Ultimate page with this mark installs `window.ultimate`, its test hook
// (web/src/sdk/test-hook.ts). On any other site the key does nothing.
//
// The second mark detaches the page from the shared UI state, so its selection and panels never move the user's
// tabs (web/src/sdk/client.ts). `navigator.webdriver` is not enough here: the CLI starts Chromium with
// `--disable-blink-features=AutomationControlled`, which makes that value false (ULT-60).
try {
  sessionStorage.setItem('ultimate.driven', '1')
  sessionStorage.setItem('ultimate.detached', '1')
} catch {
  // A page without sessionStorage access (about:blank, a sandboxed frame) has no Ultimate UI.
}
