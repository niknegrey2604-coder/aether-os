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

let island = { x: null, y: null, vertical: false, hover: false };
let dragging = false;

function pillSize() {
  if (island.vertical) return { w: 72, h: 268 };
  return { w: 318, h: 68 };
}

function placeWindow(mode) {
  if (!win) return;
  const display = screen.getPrimaryDisplay().workArea;
  if (mode === "pill") {
    const size = pillSize();
    let x = island.x;
    let y = island.y;
    if (x == null || y == null) {
      x = Math.round(display.x + (display.width - size.w) / 2);
      y = display.y + 8;
    }
    x = Math.max(display.x, Math.min(x, display.x + display.width - size.w));
    y = Math.max(display.y, Math.min(y, display.y + display.height - size.h));
    win.setBounds({ x, y, width: size.w, height: size.h });
    return;
  }
  const width = Math.min(740, display.width - 40);
  const height = Math.min(620, display.height - 40);
  const x = Math.round(display.x + (display.width - width) / 2);
  const y = display.y + 10;
  win.setBounds({ x, y, width, height });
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
    backgroundMaterial: "acrylic",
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
  let collapseArmed = false;
  win.on("focus", () => { collapseArmed = true; });
  win.on("blur", () => {
    collapseArmed = false;
  });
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
  setInterval(() => {
    if (!win) return;
    const p = screen.getCursorScreenPoint();
    const b = win.getBounds();
    win.webContents.send("cursor", { x: p.x, y: p.y, bx: b.x, by: b.y });
  }, 40);

  globalShortcut.register("Alt+Space", () => {
    if (win) win.webContents.send("hotkey", "search");
  });
  globalShortcut.register("Alt+Shift+A", () => {
    if (win) win.webContents.send("hotkey", "listen");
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
  ipcMain.handle("window:mode", (_e, mode) => { placeWindow(mode); return { vertical: island.vertical }; });
  let dragTimer = null;
  ipcMain.on("window:drag-start", () => {
    logLine("drag-start");
    if (!win) return;
    dragging = true;
    const start = screen.getCursorScreenPoint();
    const origin = win.getBounds();
    if (dragTimer) clearInterval(dragTimer);
    dragTimer = setInterval(() => {
      if (!win) return;
      const p = screen.getCursorScreenPoint();
      const display = screen.getPrimaryDisplay().workArea;
      const x = Math.max(display.x, Math.min(origin.x + p.x - start.x, display.x + display.width - origin.width));
      const y = Math.max(display.y, Math.min(origin.y + p.y - start.y, display.y + display.height - origin.height));
      win.setPosition(x, y);
    }, 16);
  });
  ipcMain.on("window:drag", (_e, delta) => {
    if (!win || dragTimer) return;
    dragging = true;
    const b = win.getBounds();
    win.setPosition(b.x + (delta.dx || 0), b.y + (delta.dy || 0));
  });
  ipcMain.handle("window:drag-end", () => {
    dragging = false;
    logLine("drag-end");
    if (dragTimer) { clearInterval(dragTimer); dragTimer = null; }
    if (!win) return { vertical: island.vertical };
    const b = win.getBounds();
    const display = screen.getPrimaryDisplay().workArea;
    const nearLeft = b.x <= display.x + 90;
    const nearRight = b.x + b.width >= display.x + display.width - 90;
    island.vertical = nearLeft || nearRight;
    island.x = island.vertical && nearRight ? display.x + display.width - pillSize().w : b.x;
    island.y = b.y;
    if (island.vertical && nearLeft) island.x = display.x + 4;
    placeWindow("pill");
    return { vertical: island.vertical, x: island.x, y: island.y };
  });
  ipcMain.handle("window:hover", (_e, hover) => {
    island.hover = Boolean(hover);
    if (win && !dragging) {
      const b = win.getBounds();
      if (b.height < 120 || island.vertical) placeWindow("pill");
    }
    return true;
  });
  ipcMain.handle("mic:status", async () => {
    const res = await runPs(`
$root = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\CapabilityAccessManager\\ConsentStore\\microphone'
$busy = $false
Get-ChildItem $root -Recurse -ErrorAction SilentlyContinue | ForEach-Object {
  $p = Get-ItemProperty $_.PSPath -ErrorAction SilentlyContinue
  if ($p.LastUsedTimeStart -gt 0 -and $p.LastUsedTimeStop -eq 0) { $busy = $true }
}
if ($busy) { '1' } else { '0' }
`, 8000);
    return { active: String(res.out).trim() === "1" };
  });
  ipcMain.handle("voice:speak", async (_e, text) => {
    const phrase = String(text || "").slice(0, 500);
    const file = path.join(os.tmpdir(), "aether-altron.mp3");
    const py = "C:\\Users\\User\\AppData\\Local\\Programs\\Python\\Python313\\python.exe";
    const spoken = await new Promise((resolve) => {
      execFile(py, ["-m", "edge_tts", "--voice", "ru-RU-DmitryNeural", "--text", phrase, "--write-media", file], { windowsHide: true, timeout: 20000 }, (err) => resolve(!err && fs.existsSync(file)));
    });
    if (spoken) return { audio: "data:audio/mpeg;base64," + fs.readFileSync(file).toString("base64") };
    const safe = phrase.replace(/'/g, "");
    await runPs(`Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.SelectVoice('Microsoft Irina Desktop'); $s.Speak('${safe}')`, 20000);
    return { audio: "" };
  });
  ipcMain.handle("voice:listen", async () => {
    const unpacked = (file) => file.replace("app.asar", "app.asar.unpacked");
    const modelDir = unpacked(path.join(__dirname, "..", "models", "vosk-model-small-ru-0.22"));
    const py = "C:\\Users\\User\\AppData\\Local\\Programs\\Python\\Python313\\python.exe";
    if (!fs.existsSync(modelDir)) return { ok: false, text: "", error: "Модель распознавания ещё не установлена" };
    const text = await new Promise((resolve) => {
      execFile(py, [unpacked(path.join(__dirname, "listen.py")), modelDir, "7"], { windowsHide: true, timeout: 20000 }, (err, stdout, stderr) => {
        if (err) resolve("");
        else resolve(String(stdout || "").trim());
      });
    });
    return { ok: true, text };
  });
  ipcMain.handle("mouse:demo", async (_e, action) => {
    const display = screen.getPrimaryDisplay().bounds;
    const point = screen.getCursorScreenPoint();
    if (action === "center") return runAgentStep({ type: "move", x: display.x + display.width / 2, y: display.y + display.height / 2 });
    if (action === "left") return runAgentStep({ type: "move", x: Math.max(0, point.x - 180), y: point.y });
    if (action === "right") return runAgentStep({ type: "move", x: point.x + 180, y: point.y });
    if (action === "up") return runAgentStep({ type: "move", x: point.x, y: Math.max(0, point.y - 140) });
    if (action === "down") return runAgentStep({ type: "move", x: point.x, y: point.y + 140 });
    if (action === "click") return runAgentStep({ type: "click", x: point.x, y: point.y });
    if (action === "circle") {
      const cx = point.x;
      const cy = point.y;
      for (let i = 0; i <= 16; i++) {
        if (agentAbort) break;
        const a = (Math.PI * 2 * i) / 16;
        await runAgentStep({ type: "move", x: cx + Math.cos(a) * 80, y: cy + Math.sin(a) * 80 });
      }
      return { ok: true };
    }
    return { ok: false };
  });
  ipcMain.handle("window:hide", () => { if (win) win.hide(); return true; });
  ipcMain.handle("app:quit", () => { app.quit(); return true; });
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
  ipcMain.handle("lyrics:get", async (_e, payload) => {
    const title = encodeURIComponent(payload?.title || "");
    const artist = encodeURIComponent(payload?.artist || "");
    if (!title) return { found: false, text: "" };
    const res = await fetch(`https://lrclib.net/api/get?track_name=${title}&artist_name=${artist}`);
    if (!res.ok) return { found: false, text: "" };
    const data = await res.json();
    const text = data.syncedLyrics || data.plainLyrics || "";
    return { found: Boolean(text), text };
  });
  ipcMain.handle("news:get", async () => {
    const res = await fetch("https://news.google.com/rss?hl=ru&gl=RU&ceid=RU:ru");
    const xml = await res.text();
    const items = [...xml.matchAll(/<item><title>(.*?)<\/title><link>(.*?)<\/link>[\s\S]*?<pubDate>(.*?)<\/pubDate>/g)].slice(0, 20).map((m) => ({
      title: m[1].replace(/<!\[CDATA\[|\]\]>/g, ""),
      link: m[2],
      date: m[3]
    }));
    return items;
  });
  ipcMain.handle("net:status", async () => {
    const wifi = await runPs("netsh wlan show interfaces", 6000);
    const text = wifi.out || "";
    const ssid = (text.match(/^\s*SSID\s*:\s*(.+)$/m) || [])[1] || "";
    const stateText = (text.match(/^\s*(State|Состояние)\s*:\s*(.+)$/m) || [])[2] || "";
    return { wifi: ssid.trim(), state: stateText.trim(), online: require("dns").promises ? true : true };
  });
  ipcMain.handle("brightness:set", async (_e, value) => {
    const level = Math.max(0, Math.min(100, Number(value) || 0));
    return runPs(`(Get-WmiObject -Namespace root/WMI -Class WmiMonitorBrightnessMethods).WmiSetBrightness(1, ${level})`, 6000);
  });
  ipcMain.handle("power:action", async (_e, action) => {
    if (action === "lock") return runPs("rundll32.exe user32.dll,LockWorkStation", 4000);
    if (action === "sleep") return runPs("rundll32.exe powrprof.dll,SetSuspendState 0,1,0", 4000);
    if (action === "reboot") return runPs("shutdown /r /t 5", 4000);
    if (action === "shutdown") return runPs("shutdown /s /t 5", 4000);
    if (action === "cancel") return runPs("shutdown /a", 4000);
    return { ok: false };
  });
  ipcMain.handle("shot:save", async () => {
    const sources = await desktopCapturer.getSources({ types: ["screen"], thumbnailSize: { width: 1920, height: 1080 } });
    const shot = sources[0];
    if (!shot) return { ok: false };
    const image = shot.thumbnail;
    clipboard.writeImage(image);
    const dir = path.join(app.getPath("pictures"), "Aether");
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `shot-${Date.now()}.png`);
    fs.writeFileSync(file, image.toPNG());
    return { ok: true, file };
  });
  ipcMain.handle("clip:plain", async () => {
    const text = clipboard.readText();
    clipboard.writeText(text);
    return text;
  });
  ipcMain.handle("settings:open", async (_e, page) => {
    const map = {
      wifi: "ms-settings:network-wifi",
      bluetooth: "ms-settings:bluetooth",
      vpn: "ms-settings:network-vpn",
      sound: "ms-settings:sound",
      display: "ms-settings:display"
    };
    if (map[page]) await shell.openExternal(map[page]);
    return true;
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
