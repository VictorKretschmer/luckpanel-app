# LuckPanel App (Android) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an Android APK that controls the LuckPanel with all panel features. The mobile UI ships inside the APK, and only API data crosses the network.

**Architecture:** A small Kotlin app opens one full-screen WebView on `https://painel.luckcraft.qd.je/app/`. A request interceptor serves every non-`/api/` path from the APK assets, so the session cookie, `X-LP` and the Origin check keep working with no CORS changes. The UI is plain HTML/CSS/ES modules, with no framework and no build step. The panel on the VPS gets five small, backward-compatible API additions. GitHub Actions builds debug APKs on every push and signed release APKs on `v*` tags. The app updates itself from GitHub Releases.

**Tech Stack:**
- Kotlin and Android Gradle Plugin, minSdk 26, current targetSdk; AndroidX WebKit (`WebViewAssetLoader`-style interception) and JUnit 4.
- Vanilla JS (ES2020 modules), with `node --test` for the pure modules.
- Python 3 stdlib (panel, on the VPS).
- GitHub Actions: `actions/setup-java`, `gradle/actions/setup-gradle`, `android-actions/setup-android`.

**Spec:** `docs/superpowers/specs/2026-12-24-luckpanel-app-design.md`. Approved mockups are in `docs/mockups/telas-v2.html`.

## Global Constraints

- Lightweight on the phone (user requirement):
  - Native side is Kotlin only. Dependencies are limited to AndroidX Core and AndroidX WebKit, plus JUnit for tests: no Compose, no OkHttp, no Retrofit, no Firebase in v1.
  - Release builds use R8 minify and resource shrinking.
  - Target size: release APK under 4 MB, with the 7 backgrounds re-encoded as JPEG quality 80 at most 1600 px wide.
  - UI is plain HTML/CSS and vanilla ES modules. No JS framework, no npm runtime dependency, no web fonts.
  - Total `www/js` under 250 KB unminified.
  - Animations are CSS-only (transform/opacity) and turned off under `prefers-reduced-motion`.
  - Background images: one `<img>` at a time, never all preloaded.
  - Timers and streams stop when the app is hidden.
- Panel origin is fixed: `https://painel.luckcraft.qd.je`. The app entry is `/app/`.
- No visual byte from the network:
  - system fonts only;
  - icons are inline SVG copied from the panel's `ICONS` object;
  - the 7 backgrounds and `logo.png` are bundled.
- All UI text in Brazilian Portuguese. No emojis anywhere in the UI.
- Theme follows the panel: dark, purple accent `#8b5cf6` / `#b49cff`, green `#22c55e`, red `#ef4444`, yellow `#eab308`.
- Every POST sends `X-LP: 1` and `credentials: "same-origin"`.
- POSTs are never retried automatically. Only GETs are retried: once, after 1.5 s.
- Request timeout is 20 s, except the console stream and uploads.
- Status polling runs only while the page is visible. Default 30 s on Wi-Fi and 60 s on mobile data; options 15 s, 30 s, 60 s and manual.
- The console keeps at most 100 lines and opens with `?tail=100`.
- Avatars, plugin icons and music are OFF by default (setting "Economia de internet").
- Login session for the app is 30 days (`"app": true` in `/api/login`).
- Update check: at most every 6 h against `https://api.github.com/repos/VictorKretschmer/luckpanel-app/releases/latest`. The release asset is named `LuckPanel-vX.Y.Z.apk`. `versionCode = X*10000 + Y*100 + Z`.
- No secret in the repository. The signing keystore and its passwords live only in GitHub secrets: `KEYSTORE_B64`, `KEYSTORE_PASS`, `KEY_ALIAS`, `KEY_PASS`.
- Panel changes are tested on the test copy (`lp/sectest_setup.sh`, `127.0.0.1:8099` over an SSH tunnel) before production. Each production deploy keeps a `*.antes-<name>` backup, and Survival Luck must stay up.
- The panel's `index.html` (scratchpad `lp/index.html`) is the reference client. For every screen, reuse the exact request paths and bodies its functions send (function names are given per task).

## Review Focus

1. **Connection drops in the middle of an action** (power, delete, save). The user expects no silent repeat and a clear message to check the server state. Test: `api.test.mjs › POST is not retried on network error`.
2. **Session expires while using the app** (30 days pass, or the admin kills the session). The user expects to land on login, not a broken screen. Test: `api.test.mjs › 401 calls onAuthLost once`.
3. **App goes to background with the console open, and comes back.** The user expects no duplicate lines and no growth past 100. Test: `console-buffer.test.mjs › dedups by seq and resets on new boot`.
4. **Opening or downloading a big file on mobile data.** The user expects a warning before spending data. Test: `netpolicy.test.mjs › confirm above 1 MB on cellular`.
5. **Partial or wrong update download.** The user expects no broken install prompt. Test: `UpdateCheckerTest › rejects file whose size differs from asset size`.

---

## File Structure

```
luckpanel-app/
  settings.gradle.kts, build.gradle.kts, gradle.properties
  app/build.gradle.kts
  app/src/main/AndroidManifest.xml
  app/src/main/java/net/luckcraft/panel/
    MainActivity.kt        WebView setup, back button, file chooser, downloads, lifecycle
    AssetRouter.kt         pure: URL -> Route (Local/Network/Blocked/External)
    Interceptor.kt         WebViewClient using AssetRouter + assets
    Bridge.kt              @JavascriptInterface "LuckApp"
    UpdateChecker.kt       pure: parse release JSON, compare versions, verify size
    Updater.kt             DownloadManager + FileProvider install
  app/src/main/res/...     adaptive icon from logo.png, file_paths.xml, theme
  app/src/test/java/net/luckcraft/panel/
    AssetRouterTest.kt, UpdateCheckerTest.kt
  app/src/main/assets/www/
    index.html, app.css, logo.png, bg/1..7.jpg
    js/lib/      pure, node-testable: api.js, store.js, fmt.js, mc.js, console-buffer.js, netpolicy.js, version.js
    js/ui/       icons.js (ICONS + wordmark), dom.js (sheet, toast, confirm, tabs, router)
    js/screens/  login.js, servers.js, server.js, console.js, files.js, plugins.js, backups.js,
                 version.js, startup.js, map.js, resources.js, access.js, alerts.js, more.js,
                 account.js, admin.js, economy.js, about.js
    js/app.js    boot + router
  test/js/*.test.mjs
  tools/devserver.py       local preview: serves www at /app/, proxies /api to the test copy
  .github/workflows/build.yml
```

---

### Task 1: App shell, asset router and CI debug build

**Files:**
- Create: Gradle files; `AndroidManifest.xml`; `MainActivity.kt`; `AssetRouter.kt`; `Interceptor.kt`; `AssetRouterTest.kt`; `www/index.html` (placeholder "LuckPanel" page); `.github/workflows/build.yml`; `.gitignore`; `README.md` (Portuguese, how to install).
- Local setup: install Node LTS (`winget install OpenJS.NodeJS.LTS`) for the JS tests.

**Interfaces:**
- Produces:
  - `sealed class Route { data class Local(val assetPath: String); object Network; object Blocked; data class External(val url: String) }`
  - `object AssetRouter { fun route(url: String, method: String = "GET"): Route }`

- [ ] **Step 1: Write `AssetRouterTest`.** Each `assertEquals` is one case:
  - `route("https://painel.luckcraft.qd.je/app/")` returns `Local("www/index.html")`;
  - `.../app/js/app.js` returns `Local("www/js/app.js")`;
  - `.../api/overview` returns `Network`;
  - a `POST` to `.../api/login` returns `Network`;
  - `.../app/../../etc/x` returns `Blocked` (no path escape);
  - `https://evil.com/x` returns `Blocked` for subresources;
  - `.../` (the root) returns `Local("www/index.html")`;
  - `.../bg/1.jpg` returns `Local("www/bg/1.jpg")`;
  - `https://cdn.modrinth.com/x.png` returns `Network` (plugin icons, only fetched when the toggle is on);
  - `https://www.youtube-nocookie.com/embed/x` returns `Network`, and `https://i.ytimg.com/x` returns `Network` (music, only when on).
- [ ] **Step 2: Implement `AssetRouter.route` and the `.github/workflows/build.yml` job `build`.**
  - The job uses JDK 17 and the Android SDK and runs `gradle testDebugUnitTest assembleDebug` (no wrapper; pin the Gradle version in `setup-gradle`).
  - It uploads `app-debug.apk` as an artifact.
  - It also has a `js` job that runs `node --test test/js/`.
- [ ] **Step 3: Implement `Interceptor` and `MainActivity`.**
  - **WebView settings:** JS on, DOM storage on, file access off, content access off. Third-party cookies off. Mixed content off.
  - **Requests:** `shouldInterceptRequest` serves `Local` from assets with the MIME type taken from the extension, and returns a 403 empty response for `Blocked`.
  - **Navigation:** `shouldOverrideUrlLoading` sends any non-panel host to `ACTION_VIEW`.
  - **Lifecycle:** `onPause` and `onResume` dispatch `visibilitychange` (the WebView does this natively; just make sure `onPause` calls `webView.onPause()`).
  - **Back button:** it calls JS `window.lpBack && lpBack()`. If that returns false, the activity finishes.
- [ ] **Step 4: Push and verify CI.** Run `git push -u origin main`. Expected: the workflow passes, and the `app-debug` artifact exists (`gh run list`, then `gh run view --log-failed` if it fails).
- [ ] **Step 5: Commit** ("Estrutura do app Android e montagem no GitHub").

### Task 2: Signing, release workflow and self-update

**Files:**
- Create: `UpdateChecker.kt`, `Updater.kt`, `Bridge.kt`, `UpdateCheckerTest.kt`, `res/xml/file_paths.xml`.
- Modify: `build.yml` (job `release` on tags `v*`); `app/build.gradle.kts` (signing from env; `versionName`/`versionCode` from `GITHUB_REF_NAME`, default `0.0.0`/`0` locally); manifest (`REQUEST_INSTALL_PACKAGES`, `INTERNET`, `ACCESS_NETWORK_STATE`, FileProvider).
- Local: install a JDK (`winget install Microsoft.OpenJDK.17`). Generate `luckpanel-release.jks` with `keytool -genkeypair -keyalg RSA -keysize 4096 -validity 10950 -alias luckpanel`, keeping it **outside the repo** in the scratchpad `app/keys/`. Set the 4 secrets with `gh secret set`.

**Interfaces:**
- Produces:
  - `data class Release(val tag: String, val code: Int, val apkUrl: String, val apkSize: Long, val notes: String)`
  - `object UpdateChecker`, with:
    - `fun versionCode(tag: String): Int` (`"v1.2.3"` gives `10203`; anything invalid gives `-1`);
    - `fun parse(json: String): Release?`;
    - `fun isNewer(r: Release, installedCode: Int): Boolean`;
    - `fun isComplete(fileSize: Long, r: Release): Boolean`.
  - JS bridge `window.LuckApp`:
    - `version(): String`;
    - `versionCode(): Int`;
    - `checkUpdate(force: Boolean): String` (JSON `{"available":bool,"tag","size","notes"}`, or `{"error"}`);
    - `startUpdate(): void`;
    - `network(): String` (`"wifi"`, `"cellular"` or `"none"`);
    - `download(url: String, name: String): void`;
    - `copy(text: String): void`;
    - `secure(on: Boolean): void` (sets or clears `FLAG_SECURE`).

- [ ] **Step 1: Write `UpdateCheckerTest`.**
  - `versionCode("v1.10.0") == 11000`, and it is greater than `versionCode("v1.9.9")`;
  - `parse(sample)` picks the asset whose name matches `LuckPanel-v*.apk`;
  - `parse` returns null when no APK asset exists;
  - `isNewer` is false for an equal code;
  - `isComplete(100, r)` is false when `apkSize` is 120.
- [ ] **Step 2: Implement `UpdateChecker`.** Use `org.json`.
- [ ] **Step 3: Implement `Updater` and `Bridge`.**
  - `checkUpdate` runs the HTTP GET on a background thread and caches the last check time in `SharedPreferences`. It honors the 6 h interval unless `force` is set.
  - `startUpdate` downloads to the app's external files dir with `DownloadManager`. It checks `isComplete`, then opens the installer through `FileProvider`. If `!packageManager.canRequestPackageInstalls()`, it opens `ACTION_MANAGE_UNKNOWN_APP_SOURCES` first.
- [ ] **Step 4: Release dry run.** Run `git tag v0.0.1 && git push --tags`. Expected: the Release `v0.0.1` exists with `LuckPanel-v0.0.1.apk`, and `apksigner verify --print-certs` (run in CI) prints the luckpanel certificate.
- [ ] **Step 5: Commit**, and hand the user the keystore file and passwords for safekeeping.

### Task 3: Panel API additions (VPS)

**Files (scratchpad, not this repo):**
- Modify: `lp/luckpanel.py`.
- Create: `lp/apptest.sh` (a curl test against the test copy).

**Interfaces:**
- Produces, for the UI tasks:
  1. `/api/*` JSON and text responses over 1 KB are gzip-encoded when `Accept-Encoding` contains `gzip`, with `Vary: Accept-Encoding`. The SSE console is never compressed.
  2. `POST /api/login {"username","password","app":true}` creates a 30-day session flagged `app: true`. `/api/admin/users` session lists show "App" for it.
  3. `GET /api/events?since=<int>&limit=<int≤200>` returns `{"events":[{"id":int,"ts":int,"kind":str,"sid":str|null,"server":str|null,"text":str,"ip":str|null,"geo":str|null}], "last": int}`.
     - The kinds are `crash_restart`, `power`, `backup_ok`, `backup_fail`, `disk_high`, `login`, `login_burst`, `ip_blocked`.
     - Admins see all events; other users see only events whose `sid` they can access, and never login or IP events.
     - Events are stored in JSONL under `DATA/events/` and kept for 30 days.
  4. `GET /api/s/<uuid>/console?tail=N` (1–500) sends only the last N lines of the backlog before streaming.
  5. `GET /api/overview?status=1` adds `status:{state,players,max_players,mem_used,mem_limit,cpu,uptime_ms,version}` to each server, using the same fields as `/api/s/<uuid>/status`.

- [ ] **Step 1: Write `lp/apptest.sh`.** It runs against the test copy and asserts:
  - (a) `curl -H 'Accept-Encoding: gzip' -D-` on `/api/overview` shows `Content-Encoding: gzip`;
  - (b) a login with `app:true` returns a `Set-Cookie` with `Max-Age=2592000`;
  - (c) after one wrong-password login and one power action, `/api/events?since=0` contains `power`, and an admin sees `login`;
  - (d) `console?tail=5` delivers no more than 5 data lines before the first new line;
  - (e) every server in `overview?status=1` has `status.state`;
  - (f) a non-admin test user gets no `login` events.
- [ ] **Step 2: Run it on the current test copy.** Expected: FAIL on (a)–(f).
- [ ] **Step 3: Implement the five additions.**
  - Hook `ev_add(kind, sid, text, ip=None)` into the existing places: the auto-restart watchdog, `s_power`, the backup create path, `vis_log` login/login_fail (burst = 5 fails per IP in 10 min), the block route, and the disk check in `vis_loop`.
- [ ] **Step 4: Re-run `apptest.sh` on a fresh test copy.** Expected: all PASS. The web panel still loads and its console still streams.
- [ ] **Step 5: Deploy to production** with a `luckpanel.py.antes-app` backup. Then `systemctl restart luckpanel`, run curl (a) and (e) against production, and ping Survival Luck.

### Task 4: UI core, login, servers and console (release v0.1.0)

**Files:**
- Create:
  - `www/index.html`, `www/app.css`;
  - `js/lib/{api,store,fmt,mc,console-buffer,netpolicy,version}.js`;
  - `js/ui/{icons,dom}.js`;
  - `js/screens/{login,servers,server,console}.js`, `js/app.js`;
  - `test/js/{api,console-buffer,netpolicy,fmt,mc}.test.mjs`;
  - `tools/devserver.py`.
- Copy into `www/`: the 7 backgrounds from `/var/lib/luckpanel/backgrounds/` (to `bg/1..7.jpg`), `logo.png`, the `ICONS` object and helper constants from `lp/index.html`, and the wordmark `<symbol>` from `lp/wordmark.py`.

**Interfaces:**
- Produces, used by every later screen:
  - `api(path, {method, body, raw, timeout, retry}) -> Promise<any>` (throws `Error` with `.status`) and `sapi(sid, path, opts)`;
  - `setAuthLost(fn)`;
  - `bytesUsed() -> {today, month}`;
  - `store.get(key, fallback)`, `store.set(key, value)`;
  - `fmtBytes(n)`, `fmtUptime(ms)`, `fmtAgo(ts)`;
  - `mcToHtml(line) -> string`, with ANSI and § colors and escaped text;
  - `class ConsoleBuffer { constructor(max=100); push({s, l}) -> bool; reset(boot); lines }`;
  - `confirmNeeded(sizeBytes, network) -> bool` (true when cellular and the size is over 1 048 576);
  - `pollMs(setting, network) -> number|null`;
  - `ic(name, cls) -> string`;
  - `sheet({title, items:[{icon,label,danger,onClick}]})`, `toast(msg, type)`, `confirmBox({title, text, ok, danger}) -> Promise<bool>`;
  - `router.go(route)`, `router.back() -> bool` (bound to `window.lpBack`);
  - `screen modules export { mount(el, params), unmount() }`.

- [ ] **Step 1: Write the JS tests:**
  - `api.test.mjs`, with a stubbed global `fetch`:
    - `GET retried once after network error`;
    - `POST is not retried on network error`;
    - `401 calls onAuthLost once`;
    - `sends X-LP: 1 on POST`;
    - `counts response bytes into bytesUsed().today`;
  - `console-buffer.test.mjs`:
    - `keeps at most 100 lines`;
    - `dedups by seq and resets on new boot`;
  - `netpolicy.test.mjs`:
    - `confirm above 1 MB on cellular`;
    - `no confirm on wifi`;
    - `pollMs("auto","cellular") === 60000`;
    - `pollMs("manual",x) === null`;
  - `mc.test.mjs`:
    - `§a becomes green span`;
    - `escapes < and &`.
- [ ] **Step 2: Run `node --test test/js/`.** Expected: FAIL (modules missing).
- [ ] **Step 3: Implement the libraries.** Run the tests again; expected: PASS.
- [ ] **Step 4: Implement `tools/devserver.py`.**
  - It serves `www/` at `http://127.0.0.1:8770/app/` and proxies `/api/*` to `http://127.0.0.1:8099` (the test copy, through the SSH tunnel).
  - It rewrites `Host`/`Origin` so the panel's Origin check passes, and strips `Secure` from `Set-Cookie`.
- [ ] **Step 5: Implement the screens, following `docs/mockups/telas-v2.html`.**
  - **Login:** uses `showLogin` in the reference client and posts `app:true`. The bridge sets `FLAG_SECURE` while the login screen is visible (`LuckApp.secure(true|false)`).
  - **Servers:** a card list from `/api/overview?status=1`. The last response is kept in `store`, shown instantly on open with an "atualizado há X" note, and replaced when the fresh data arrives. With no connection, the list shows a "Sem conexão" banner and the power buttons are disabled. Power buttons use the per-server `/power` body as in `refreshStatus`/`refreshHome`. Polling follows `pollMs`.
  - **Server shell:** layout B, with the top power buttons, a bottom bar (Console · Arquivos · Plugins · Mais) and a "Mais" sheet.
  - **Console:** an `EventSource(S("/console?tail=100"))` like `startConsole`, plus `ConsoleBuffer`, editable quick chips stored with `store`, and the `/command` body `{command}`. The stream closes on `visibilitychange` hidden and reopens on visible.
- [ ] **Step 6: Verify in the dev server at mobile size.**
  - Run `resize_window` with preset `mobile`, log in as the test admin, and power on/off a test server.
  - Expected: the console shows ≤100 lines, and the Network panel shows only `/api/*` requests.
- [ ] **Step 7: Release `v0.1.0`.**
  - Commit, tag and push. The user then installs the APK on the A05s: open the Release page on the phone, download it, and allow installs from the browser.
  - Verify: the app opens, login works, servers are listed, and the console streams.

### Task 5: Files

**Files:** Create `js/screens/files.js`. Modify `app.css`.

**Interfaces:**
- Consumes: Task 4 (`sapi`, `sheet`, `confirmBox`, `confirmNeeded`, `LuckApp.download`).
- Reference functions: `loadDir`, `renderFiles`, `openMenu`, `del`, `compress`, `uploadOne`, `openEditor`, `saveEditor`, and the `BIN`/`ARCH` constants.

- [ ] **Step 1: Add the test `files-util.test.mjs`:**
  - `isBinary("x.jar")`;
  - `isArchive("a.tar.gz")`;
  - `joinPath("/","a") === "/a"`;
  - `parentPath("/a/b") === "/a"`.
  - Put these helpers in `js/lib/fmt.js`.
- [ ] **Step 2: Implement the file screen.**
  - **List:** tap opens a folder or the editor. Before opening text over 1 MB on cellular, call `confirmNeeded`.
  - **Long-press sheet:** Editar, Renomear, Duplicar, Compactar, Extrair, Baixar, Apagar. Downloads go through `LuckApp.download` with the `/files/download?path=` URL.
  - **"+" button:** Nova pasta, Novo arquivo, Enviar do celular (`<input type=file multiple>`, uploaded like `uploadOne`).
  - **Editor:** a full-screen textarea with a Salvar button.
  - **Breadcrumbs.**
- [ ] **Step 3: Verify on the dev server.** Create, edit, rename, compress, extract and delete in a test server. Each action shows a toast, and the list refreshes.
- [ ] **Step 4: Release `v0.2.0`.**

### Task 6: Acessos

**Files:** Create `js/screens/access.js`.

**Interfaces:**
- Consumes: Task 4.
- Reference functions: `loadVisits`, `vDraw`, `vTops`, `vLoadList`, `vOpenIp`, `vBlock`, `vBlocked`; endpoints `/api/admin/visits*`.

- [ ] **Step 1: Implement the Acessos screen (admin only; the tab is hidden for others).**
  - **Stat tiles:** Agora, Hoje, Robôs hoje, Logins/senha errada.
  - **Chart:** an SVG bar chart with a Dia/Mês/Ano segment, one series, accent purple, and tap tooltips.
  - **Tops:** countries, cities, providers, devices and referrers.
  - **"Quem entrou" list:** filter chips Tudo/Pessoas/Site/Painel/Entrou/Senha errada/Robôs, plus search. Paged at 100, with "Carregar mais".
  - **IP detail:** a sheet with Copiar IP and Bloquear/Desbloquear. Blocking is disabled for the user's own IP (`me`).
  - **Blocked list.**
  - **Footer:** the "IP Geolocation by DB-IP" credit.
- [ ] **Step 2: Verify on the dev server** with visits on the test copy. Expected: the numbers match the web panel's admin view for the same copy.
- [ ] **Step 3: Release `v0.3.0`.**

### Task 7: Avisos, Economia de internet and Sobre/atualização

**Files:** Create `js/screens/{alerts,economy,about,more}.js` and `test/js/alerts.test.mjs`.

**Interfaces:**
- Consumes: Task 3 `/api/events`; Task 2 `LuckApp.checkUpdate`/`startUpdate`/`network`; Task 4 `bytesUsed`, `store`, `pollMs`.
- Produces: `unreadCount(events, lastSeenId) -> int` in `js/lib/store.js`, and the badge on the Avisos tab.

- [ ] **Step 1: Write the test `alerts.test.mjs`:**
  - `unreadCount` counts only `id > lastSeen`;
  - `eventText(e)` gives Portuguese text per kind (for example, `crash_restart` gives "Survival Luck caiu e foi religado sozinho").
- [ ] **Step 2: Implement the Avisos screen.**
  - **Timeline:** grouped by day, with new items marked. Opening the tab sets `lastSeenId`.
  - **Fetch:** `/api/events?since=` on app open and on each status poll.
- [ ] **Step 3: Implement the Economia screen.**
  - Toggles stored with `store`: master, interval, music, avatars/plugin icons, console 100 lines.
  - Data used today and this month from `bytesUsed`.
- [ ] **Step 4: Implement Sobre and the update banner.**
  - **Sobre:** shows the app version and has a "Verificar atualização" button.
  - **Banner on app open:** "Nova versão X.Y.Z — Atualizar", with the size and notes. On cellular, confirm before downloading.
  - **Mais menu:** links to Minha conta, Admin (admin only), Economia, Sobre and Sair.
  - **Music:** when the Economia music toggle is on, a mini player appears in Mais. It uses the panel's `TRACKS` list, the `musInit`/`musPlay` logic and the YouTube nocookie embed. When the toggle is off, no YouTube request is made.
- [ ] **Step 5: Verify on the device.**
  - Tag `v0.4.0`, then open v0.3.0 on the phone. Expected: the banner appears, the update installs, and the version shows 0.4.0.

### Task 8: Plugins, Backups, Versão, Inicialização

**Files:** Create `js/screens/{plugins,backups,version,startup}.js`.

**Interfaces:**
- Consumes: Task 4.
- Reference functions: `loadPlugins`, `installPlugin`, `loadBackups`, `loadVersion`, `loadStartup`.

- [ ] **Step 1: Implement Plugins.**
  - Installed list with on/off toggle and delete.
  - Search across Modrinth and Hangar through the panel endpoints the reference uses. Icons appear only if the Economia toggle allows them; otherwise show initials.
  - Install by link or by sending a `.jar`.
- [ ] **Step 2: Implement Backups.** Create, restore (with confirmation), download and delete.
- [ ] **Step 3: Implement Versão.** Type plus version picker, with the warning that the server will be shut down.
- [ ] **Step 4: Implement Inicialização.** Java 8–25, memory, flags, start command and LuckLauncher on/off.
- [ ] **Step 5: Verify on the dev server** against a test server: install a plugin, create and restore a backup, change the version, and save the startup settings.
- [ ] **Step 6: Release `v0.5.0`.**

### Task 9: Mapa

**Files:** Create `js/screens/map.js`.

**Interfaces:**
- Consumes: Task 4.
- Reference functions: `loadMap`, `mapRender`, `mapLayer`, `mapZoom`, `mapBlockAt`, `mapLegend`, plus the `MSCALES` constants and the map endpoints.

- [ ] **Step 1: Implement the map.**
  - **Gestures:** pointer-event pan, two-finger pinch zoom and +/- buttons.
  - **Tiles:** the same tile requests as the reference. Tiles go through the browser cache (the panel's cache headers) and are not re-fetched while panning back.
  - **Structures:** markers with legend toggles stored with `store`. Tapping a marker shows a sheet with its coordinates and Copiar.
  - **Navigation:** go-to X/Z and a spawn button.
  - **Seed:** shown with a copy button.
  - **Version notice:** the approximate-version warning for 26.x.
- [ ] **Step 2: Verify on the dev server** with the test copy seeds. Pan, pinch-zoom (emulated) and tap a structure.
- [ ] **Step 3: Release `v0.6.0`.**

### Task 10: Admin, Minha conta, Recursos, criar/apagar servidor

**Files:** Create `js/screens/{admin,account,resources}.js` and modify `servers.js` ("+") and `server.js` ("Mais").

**Interfaces:**
- Consumes: Task 4.
- Reference functions:
  - `openNew`, `setType`, `loadNewVersions` (create);
  - `loadSettings` (resources and delete);
  - `loadAccount` and `shrinkImage` (avatar);
  - `openAdmin`, `openUser`, `renderPerms`, `loadLook`;
  - `/api/admin/smtp`, `/api/admin/activity`, `/api/admin/sessions/kill`.

- [ ] **Step 1: Implement Minha conta.** Photo (resized client-side like `shrinkImage`), name, e-mail and password change.
- [ ] **Step 2: Implement Admin**, in sub-screens:
  - **Contas:** list, create/invite, edit with the per-server permission matrix, reset, delete;
  - **Aparência:** backgrounds, interval and dim. This only affects the web panel, so add a note saying the app uses its own bundled backgrounds;
  - **E-mail (SMTP):** form plus test;
  - **Atividade:** list;
  - **Sessões:** list with kill, where app sessions show "App".
- [ ] **Step 3: Implement Recursos and server deletion.** Recursos (memory limit, CPU limit, port) and Apagar servidor (type the name to confirm) live in the server "Mais" menu. The "+" button on Servers runs the create flow.
- [ ] **Step 4: Verify on the dev server.** Create a test user with permissions, log in as that user, and check that the Acessos tab, admin items and the power buttons respect the permissions. Then create and delete a test server.
- [ ] **Step 5: Release `v1.0.0`.** Update the README with the full feature list and the install and update instructions in Portuguese.
