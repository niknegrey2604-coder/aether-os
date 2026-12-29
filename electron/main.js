const { app, BrowserWindow, ipcMain, clipboard, shell, Tray, Menu, nativeImage, globalShortcut, screen, desktopCapturer, dialog } = require("electron");
const path = require("path");
const fs = require("fs");
const os = require("os");
const { spawn, execFile } = require("child_process");

const DATA = path.join(app.getPath("userData"));
const STORE = path.join(DATA, "state.json");

let win = null;
let tray = null;
let clipTimer = null;
let lastClip = "";
let agentAbort = false;
let t9Proc = null;

const defaultState = () => ({
  clipboard: [],
  shelf: [],
  notes: "",
  todos: [],
  settings: {
    character: "eyes",
    pet: "Уголёк",
    holiday: "dates",
    snow: 40,
    t9: true,
    city: "Москва",
    lat: 55.7558,
    lon: 37.6173,
    model: "qwen2.5:7b",
    assistantName: "Альтрон",
    assistantOn: false,
    volume: 30
  }
});

function loadState() {
  try {
    return { ...defaultState(), ...JSON.parse(fs.readFileSync(STORE, "utf8")) };
  } catch {
    return defaultState();
  }
}

function saveState(state) {
  fs.mkdirSync(DATA, { recursive: true });
  fs.writeFileSync(STORE, JSON.stringify(state, null, 2));
}

let state = null;

function runPs(script, timeout = 12000) {
  return new Promise((resolve) => {
    const child = execFile(
      "powershell.exe",
      ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", script],
      { windowsHide: true, timeout, maxBuffer: 8 * 1024 * 1024 },
      (err, stdout, stderr) => {
        if (err) resolve({ ok: false, error: String(stderr || err.message || err), out: String(stdout || "") });
        else resolve({ ok: true, out: String(stdout || "").trim() });
      }
    );
    child.on("error", (e) => resolve({ ok: false, error: String(e), out: "" }));
  });
}

const MEDIA_PS = `
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
$OutputEncoding = [Console]::OutputEncoding
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime | Out-Null
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
function Await($WinRtTask, $ResultType) {
  $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
  $netTask = $asTask.Invoke($null, @($WinRtTask))
  $netTask.Wait(-1) | Out-Null
  $netTask.Result
}
[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime] | Out-Null
$mgr = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
$session = $mgr.GetCurrentSession()
if (-not $session) { '{"playing":false}'; exit 0 }
$props = Await ($session.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
$info = $session.GetPlaybackInfo()
$timeline = $session.GetTimelineProperties()
$status = [string]$info.PlaybackStatus
$obj = [ordered]@{
  playing = ($status -eq 'Playing')
  title = [string]$props.Title
  artist = [string]$props.Artist
  app = [string]$session.SourceAppUserModelId
  position = [int]$timeline.Position.TotalSeconds
  duration = [int]$timeline.EndTime.TotalSeconds
}
$obj | ConvertTo-Json -Compress
`;

async function mediaStatus() {
  const res = await runPs(MEDIA_PS, 8000);
  if (!res.ok) return { playing: false, title: "", artist: "", app: "", position: 0, duration: 0 };
  try { return JSON.parse(res.out); } catch { return { playing: false }; }
}

async function mediaCommand(cmd) {
  const map = { play: "TryPlayAsync", pause: "TryPauseAsync", next: "TrySkipNextAsync", prev: "TrySkipPreviousAsync", toggle: "TryTogglePlayPauseAsync" };
  const method = map[cmd] || "TryTogglePlayPauseAsync";
  const script = MEDIA_PS.replace(
    "$obj | ConvertTo-Json -Compress",
    `Await ($session.${method}()) ([bool]) | Out-Null; 'ok'`
  );
  return runPs(script, 8000);
}

async function setVolume(percent) {
  const p = Math.max(0, Math.min(100, Number(percent) || 0));
  const script = `
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioEndpointVolume {
  int f(); int g(); int h(); int i();
  int SetMasterVolumeLevelScalar(float fLevel, Guid pguidEventContext);
  int j();
  int GetMasterVolumeLevelScalar(out float pfLevel);
}
[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice { int Activate(ref Guid id, int clsCtx, int activationParams, out IAudioEndpointVolume aev); }
[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator { int f(); int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice endpoint); }
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumeratorComObject {}
public class Audio {
  public static void Set(float level) {
    var enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumeratorComObject());
    IMMDevice dev; enumerator.GetDefaultAudioEndpoint(0, 1, out dev);
    Guid iid = typeof(IAudioEndpointVolume).GUID;
    IAudioEndpointVolume ep; dev.Activate(ref iid, 23, 0, out ep);
    ep.SetMasterVolumeLevelScalar(level, Guid.Empty);
  }
}
"@
[Audio]::Set(${(p / 100).toFixed(3)})
`;
  return runPs(script, 8000);
}

async function getVolume() {
  const script = `
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioEndpointVolume {
  int f(); int g(); int h(); int i();
  int SetMasterVolumeLevelScalar(float fLevel, Guid pguidEventContext);
  int j();
  int GetMasterVolumeLevelScalar(out float pfLevel);
}
[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice { int Activate(ref Guid id, int clsCtx, int activationParams, out IAudioEndpointVolume aev); }
[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator { int f(); int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice endpoint); }
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumeratorComObject {}
public class Audio {
  public static float Get() {
    var enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumeratorComObject());
    IMMDevice dev; enumerator.GetDefaultAudioEndpoint(0, 1, out dev);
    Guid iid = typeof(IAudioEndpointVolume).GUID;
    IAudioEndpointVolume ep; dev.Activate(ref iid, 23, 0, out ep);
    float level; ep.GetMasterVolumeLevelScalar(out level); return level;
  }
}
"@
[int]([Audio]::Get() * 100)
`;
  const res = await runPs(script, 8000);
  const n = Number(res.out);
  return Number.isFinite(n) ? n : 30;
}

function findVoiceStudio() {
  const candidates = [
    path.join(process.env.LOCALAPPDATA || "", "Programs", "VoiceStudio", "VoiceStudio.exe"),
    path.join(process.env.LOCALAPPDATA || "", "VoiceStudio", "VoiceStudio.exe"),
    path.join(process.env.PROGRAMFILES || "", "VoiceStudio", "VoiceStudio.exe"),
    path.join(os.homedir(), "AppData", "Local", "Programs", "voicestudio", "VoiceStudio.exe")
  ];
  return candidates.find((p) => p && fs.existsSync(p)) || "";
}

function placeWindow(mode) {
  if (!win) return;
  const display = screen.getPrimaryDisplay().workArea;
  const sizes = {
    pill: { w: 292, h: 52 },
    music: { w: 980, h: 380 },
    panel: { w: 1040, h: 680 },
    settings: { w: 1040, h: 700 }
  };
  const size = sizes[mode] || sizes.pill;
  const x = Math.round(display.x + (display.width - size.w) / 2);
  const y = mode === "pill" ? display.y + 8 : display.y + 8;
  win.setBounds({ x, y, width: size.w, height: size.h });
}

function createWindow() {
  win = new BrowserWindow({
    width: 292,
    height: 52,
    frame: false,
    transparent: true,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: false,
    hasShadow: false,
    backgroundColor: "#00000000",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  win.setAlwaysOnTop(true, "screen-saver");
  win.loadFile(path.join(__dirname, "..", "renderer", "index.html"));
  placeWindow("pill");
  win.on("closed", () => { logLine("window closed"); win = null; });
  win.webContents.on("render-process-gone", (_e, details) => logLine("renderer gone " + JSON.stringify(details)));
  win.webContents.on("did-fail-load", (_e, code, desc) => logLine("load fail " + code + " " + desc));
}

function pushClip() {
  const text = clipboard.readText();
  const image = clipboard.readImage();
  let item = null;
  if (text && text !== lastClip) {
    lastClip = text;
    item = { id: Date.now(), type: "text", text, at: new Date().toISOString() };
  } else if (!text && !image.isEmpty()) {
    const png = image.toDataURL();
    if (png !== lastClip) {
      lastClip = png;
      item = { id: Date.now(), type: "image", text: "Изображение", image: png, at: new Date().toISOString() };
    }
  }
  if (!item) return;
  state.clipboard.unshift(item);
  state.clipboard = state.clipboard.slice(0, 80);
  saveState(state);
  if (win) win.webContents.send("clip", item);
}

async function ollama(pathname, body) {
  const res = await fetch("http://127.0.0.1:11434" + pathname, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined
  });
  if (!res.ok) throw new Error("Ollama " + res.status);
  return res.json();
}

function mouseScript(action, x, y) {
  return `
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class MouseOps {
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int X, int Y);
  [DllImport("user32.dll")] public static extern void mouse_event(int dwFlags, int dx, int dy, int dwData, int dwExtraInfo);
}
"@
[MouseOps]::SetCursorPos(${Math.round(x)}, ${Math.round(y)})
Start-Sleep -Milliseconds 40
if ('${action}' -eq 'click') { [MouseOps]::mouse_event(0x0002,0,0,0,0); [MouseOps]::mouse_event(0x0004,0,0,0,0) }
if ('${action}' -eq 'right') { [MouseOps]::mouse_event(0x0008,0,0,0,0); [MouseOps]::mouse_event(0x0010,0,0,0,0) }
if ('${action}' -eq 'double') { [MouseOps]::mouse_event(0x0002,0,0,0,0); [MouseOps]::mouse_event(0x0004,0,0,0,0); Start-Sleep -Milliseconds 40; [MouseOps]::mouse_event(0x0002,0,0,0,0); [MouseOps]::mouse_event(0x0004,0,0,0,0) }
`;
}

async function typeText(text) {
  const prev = clipboard.readText();
  clipboard.writeText(String(text || ""));
  await runPs(`
Add-Type -AssemblyName System.Windows.Forms
[System.Windows.Forms.SendKeys]::SendWait('^v')
`, 5000);
  setTimeout(() => clipboard.writeText(prev), 400);
}

async function runAgentStep(step) {
  if (agentAbort) return { ok: false, stopped: true };
  if (step.type === "open") {
    await shell.openExternal(step.url);
    return { ok: true };
  }
  if (step.type === "app") {
    spawn(step.path, step.args || [], { detached: true, stdio: "ignore" }).unref();
    return { ok: true };
  }
  if (step.type === "move" || step.type === "click" || step.type === "right" || step.type === "double") {
    await runPs(mouseScript(step.type === "move" ? "move" : step.type, step.x, step.y), 5000);
    return { ok: true };
  }
  if (step.type === "type") {
    await typeText(step.text);
    return { ok: true };
  }
  if (step.type === "keys") {
    const safe = String(step.keys || "").replace(/'/g, "");
    await runPs(`Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('${safe}')`, 5000);
    return { ok: true };
  }
  if (step.type === "wait") {
    await new Promise((r) => setTimeout(r, Math.min(5000, Number(step.ms) || 500)));
    return { ok: true };
  }
  return { ok: false, error: "unknown step" };
}

function startT9Hook() {
  if (t9Proc) return;
  const script = `
Add-Type -TypeDefinition @"
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
public class KeyHook {
  private const int WH_KEYBOARD_LL = 13;
  private static IntPtr hook = IntPtr.Zero;
  private static LowLevelKeyboardProc proc = Hook;
  public delegate IntPtr LowLevelKeyboardProc(int nCode, IntPtr wParam, IntPtr lParam);
  [DllImport("user32.dll")] static extern IntPtr SetWindowsHookEx(int idHook, LowLevelKeyboardProc lpfn, IntPtr hMod, uint dwThreadId);
  [DllImport("user32.dll")] static extern IntPtr CallNextHookEx(IntPtr hhk, int nCode, IntPtr wParam, IntPtr lParam);
  [DllImport("kernel32.dll")] static extern IntPtr GetModuleHandle(string lpModuleName);
  [DllImport("user32.dll")] static extern int ToUnicode(uint vk, uint scan, byte[] state, StringBuilder buf, int cch, uint flags);
  [DllImport("user32.dll")] static extern bool GetKeyboardState(byte[] state);
  public static void Run() {
    hook = SetWindowsHookEx(WH_KEYBOARD_LL, proc, GetModuleHandle(null), 0);
    MSG msg;
    while (GetMessage(out msg, IntPtr.Zero, 0, 0) > 0) {}
  }
  static IntPtr Hook(int nCode, IntPtr wParam, IntPtr lParam) {
    if (nCode >= 0 && wParam == (IntPtr)0x0100) {
      int vk = Marshal.ReadInt32(lParam);
      byte[] state = new byte[256];
      GetKeyboardState(state);
      StringBuilder sb = new StringBuilder(8);
      int rc = ToUnicode((uint)vk, 0, state, sb, sb.Capacity, 0);
      if (vk == 0x08) Console.WriteLine("BACK");
      else if (vk == 0x20) Console.WriteLine("SPACE");
      else if (vk == 0x0D) Console.WriteLine("ENTER");
      else if (rc > 0) Console.WriteLine("CHAR " + sb.ToString());
      Console.Out.Flush();
    }
    return CallNextHookEx(hook, nCode, wParam, lParam);
  }
  [StructLayout(LayoutKind.Sequential)] struct MSG { public IntPtr hwnd; public uint message; public IntPtr wParam; public IntPtr lParam; public uint time; public int x; public int y; }
  [DllImport("user32.dll")] static extern int GetMessage(out MSG lpMsg, IntPtr hWnd, uint min, uint max);
}
"@
[KeyHook]::Run()
`;
  t9Proc = spawn("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", script], { windowsHide: true });
  let buf = "";
  t9Proc.stdout.on("data", (chunk) => {
    buf += chunk.toString("utf8");
    const lines = buf.split(/\r?\n/);
    buf = lines.pop();
    for (const line of lines) {
      if (win) win.webContents.send("t9-key", line.trim());
    }
  });
  t9Proc.on("exit", () => { t9Proc = null; });
}

function stopT9Hook() {
  if (!t9Proc) return;
  try { t9Proc.kill(); } catch {}
  t9Proc = null;
}

function logLine(text) {
  try {
    fs.mkdirSync(DATA, { recursive: true });
    fs.appendFileSync(path.join(DATA, "aether.log"), new Date().toISOString() + " " + text + "\n");
  } catch {}
}

process.on("uncaughtException", (err) => logLine("uncaught " + (err && err.stack || err)));
process.on("unhandledRejection", (err) => logLine("rejection " + (err && err.stack || err)));

app.whenReady().then(() => {
  logLine("ready");
  state = loadState();
  lastClip = clipboard.readText() || "";
  createWindow();
  const icon = nativeImage.createEmpty();
  tray = new Tray(icon);
  tray.setToolTip("Aether OS");
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: "Показать остров", click: () => { if (win) { win.show(); placeWindow("pill"); } } },
    { label: "Выход", click: () => app.quit() }
  ]));
  tray.on("click", () => { if (win) win.show(); });

  clipTimer = setInterval(pushClip, 700);

  globalShortcut.register("Alt+Space", () => {
    if (win) win.webContents.send("hotkey", "search");
  });
  globalShortcut.register("Control+Shift+X", () => {
    agentAbort = true;
    if (win) win.webContents.send("hotkey", "stop");
  });

  if (state.settings.t9) startT9Hook();

  ipcMain.handle("state:get", () => state);
  ipcMain.handle("state:save", (_e, next) => {
    state = { ...state, ...next, settings: { ...state.settings, ...(next.settings || {}) } };
    saveState(state);
    if (state.settings.t9) startT9Hook(); else stopT9Hook();
    return state;
  });
  ipcMain.handle("window:mode", (_e, mode) => { placeWindow(mode); return true; });
  ipcMain.handle("window:hide", () => { if (win) win.hide(); return true; });
  ipcMain.handle("clip:copy", (_e, text) => { clipboard.writeText(String(text || "")); lastClip = String(text || ""); return true; });
  ipcMain.handle("clip:clear", () => { state.clipboard = []; saveState(state); return state.clipboard; });
  ipcMain.handle("open:url", (_e, url) => shell.openExternal(String(url)));
  ipcMain.handle("media:status", () => mediaStatus());
  ipcMain.handle("media:cmd", (_e, cmd) => mediaCommand(cmd));
  ipcMain.handle("volume:get", () => getVolume());
  ipcMain.handle("volume:set", (_e, value) => setVolume(value));
  ipcMain.handle("weather:get", async () => {
    const { lat, lon, city } = state.settings;
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,relative_humidity_2m&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=auto&forecast_days=7`;
    const res = await fetch(url);
    const data = await res.json();
    return { city, ...data };
  });
  ipcMain.handle("models:list", async () => {
    try {
      const data = await ollama("/api/tags");
      return (data.models || []).map((m) => m.name);
    } catch {
      return [];
    }
  });
  ipcMain.handle("ai:chat", async (_e, payload) => {
    const model = payload.model || state.settings.model;
    const messages = payload.messages || [];
    const data = await ollama("/api/chat", { model, messages, stream: false });
    return data.message?.content || "";
  });
  ipcMain.handle("screen:shot", async () => {
    const sources = await desktopCapturer.getSources({ types: ["screen"], thumbnailSize: { width: 1280, height: 720 } });
    const shot = sources[0];
    return shot ? shot.thumbnail.toDataURL() : "";
  });
  ipcMain.handle("agent:run", async (_e, steps) => {
    agentAbort = false;
    const log = [];
    for (const step of steps || []) {
      if (agentAbort) { log.push("stopped"); break; }
      log.push(await runAgentStep(step));
    }
    return { stopped: agentAbort, log };
  });
  ipcMain.handle("agent:stop", () => { agentAbort = true; return true; });
  ipcMain.handle("studio:status", () => ({ path: findVoiceStudio(), installed: Boolean(findVoiceStudio()) }));
  ipcMain.handle("studio:launch", () => {
    const exe = findVoiceStudio();
    if (!exe) return { ok: false };
    spawn(exe, [], { detached: true, stdio: "ignore" }).unref();
    return { ok: true, path: exe };
  });
  ipcMain.handle("studio:download", async () => {
    const url = "https://github.com/debpalash/VoiceStudio/releases/download/v0.6.3/VoiceStudio-0.6.3-win-x64.exe";
    await shell.openExternal(url);
    return { ok: true, url };
  });
  ipcMain.handle("apps:open", async (_e, name) => {
    const map = {
      telegram: path.join(process.env.APPDATA || "", "Telegram Desktop", "Telegram.exe"),
      discord: path.join(process.env.LOCALAPPDATA || "", "Discord", "Update.exe"),
      spotify: path.join(process.env.APPDATA || "", "Spotify", "Spotify.exe"),
      yandex: path.join(process.env.LOCALAPPDATA || "", "Programs", "YandexMusic", "Яндекс Музыка.exe")
    };
    const target = map[name];
    if (target && fs.existsSync(target)) {
      if (name === "discord") spawn(target, ["--processStart", "Discord.exe"], { detached: true, stdio: "ignore" }).unref();
      else spawn(target, [], { detached: true, stdio: "ignore" }).unref();
      return { ok: true, launched: true };
    }
    return { ok: false, launched: false };
  });
  ipcMain.handle("sys:stats", () => {
    const total = os.totalmem();
    const free = os.freemem();
    const cpus = os.cpus();
    const idle = cpus.reduce((s, c) => s + c.times.idle, 0);
    const all = cpus.reduce((s, c) => s + Object.values(c.times).reduce((a, b) => a + b, 0), 0);
    return {
      cpu: Math.round((1 - idle / all) * 100),
      memUsed: Math.round((total - free) / 1024 / 1024 / 1024 * 10) / 10,
      memTotal: Math.round(total / 1024 / 1024 / 1024 * 10) / 10
    };
  });
  ipcMain.handle("dialog:save", async () => {
    const result = await dialog.showSaveDialog(win, { defaultPath: "aether-backup.json" });
    if (result.canceled || !result.filePath) return false;
    fs.writeFileSync(result.filePath, JSON.stringify(state, null, 2));
    return true;
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("will-quit", () => {
  globalShortcut.unregisterAll();
  stopT9Hook();
  if (clipTimer) clearInterval(clipTimer);
});
