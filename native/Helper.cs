using System;
using System.IO;
using System.Text;
using System.Threading;
using System.Collections.Generic;
using System.Collections;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Web.Script.Serialization;
using System.Drawing;
using System.Drawing.Imaging;
using System.Windows.Automation;
using Microsoft.Win32;
using System.Management;
using System.Net.NetworkInformation;

[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioEndpointVolume {
  int f(); int g(); int h(); int i();
  int SetMasterVolumeLevelScalar(float fLevel, Guid ctx);
  int j();
  int GetMasterVolumeLevelScalar(out float l);
  int a(); int b(); int c(); int d();
  int SetMute([MarshalAs(UnmanagedType.Bool)] bool m, Guid ctx);
  int GetMute(out bool m);
}
[Guid("C02216F6-8C67-4B5B-9D00-D008E73E0064"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioMeterInformation { int GetPeakValue(out float p); }
[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice { int Activate(ref Guid id, int clsCtx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o); }
[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator { int f(); [PreserveSig] int GetDefaultAudioEndpoint(int flow, int role, out IMMDevice e); }
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumeratorComObject {}

static class H {
  [StructLayout(LayoutKind.Sequential)] struct POINT { public int X, Y; }
  [StructLayout(LayoutKind.Sequential)] struct RECT { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] struct KI { public ushort vk, scan; public uint flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Sequential)] struct MI { public int dx, dy; public uint data, flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Explicit)] struct U { [FieldOffset(0)] public KI k; [FieldOffset(0)] public MI m; }
  [StructLayout(LayoutKind.Sequential)] struct INPUT { public uint type; public U u; }
  [StructLayout(LayoutKind.Sequential)] struct SPS { public byte AC, Flag, Pct, Saver; public int Life, Full; }
  delegate bool EnumProc(IntPtr h, IntPtr l);

  [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] static extern bool GetCursorPos(out POINT p);
  [DllImport("user32.dll")] static extern void mouse_event(uint f, int dx, int dy, int data, IntPtr e);
  [DllImport("user32.dll")] static extern uint SendInput(uint n, INPUT[] i, int size);
  [DllImport("user32.dll")] static extern int GetSystemMetrics(int i);
  [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr v);
  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc p, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint c);
  [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern bool AttachThreadInput(uint a, uint b, bool f);
  [DllImport("user32.dll")] static extern bool BringWindowToTop(IntPtr h);
  [DllImport("user32.dll")] static extern bool LockWorkStation();
  [DllImport("user32.dll")] static extern uint GetClipboardSequenceNumber();
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr SendMessageTimeout(IntPtr h, uint m, IntPtr w, string l, uint f, uint t, out IntPtr r);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindow(string c, string t);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int cx, int cy, uint f);
  [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
  [DllImport("kernel32.dll")] static extern bool GetSystemPowerStatus(out SPS s);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int s);
  [DllImport("powrprof.dll")] static extern bool SetSuspendState(bool h, bool f, bool d);

  static JavaScriptSerializer J = new JavaScriptSerializer();
  static HashSet<uint> own = new HashSet<uint>();
  static IntPtr lastFg = IntPtr.Zero;
  static volatile bool abort = false;
  static object outLock = new object();
  static StreamWriter W;
  static string shots;

  static void Emit(object o) { lock (outLock) { W.WriteLine(J.Serialize(o)); W.Flush(); } }
  static Dictionary<string, object> D(params object[] kv) { var d = new Dictionary<string, object>(); for (int i = 0; i < kv.Length; i += 2) d[(string)kv[i]] = kv[i + 1]; return d; }
  static int I(Dictionary<string, object> a, string k, int def) { object v; return a.TryGetValue(k, out v) && v != null ? (int)Math.Round(Convert.ToDouble(v)) : def; }
  static string S(Dictionary<string, object> a, string k) { object v; return a.TryGetValue(k, out v) && v != null ? Convert.ToString(v) : ""; }
  static bool B(Dictionary<string, object> a, string k) { object v; return a.TryGetValue(k, out v) && v is bool && (bool)v; }

  static string Title(IntPtr h) { var s = new StringBuilder(512); GetWindowText(h, s, 512); return s.ToString(); }
  static string Cls(IntPtr h) { var s = new StringBuilder(256); GetClassName(h, s, 256); return s.ToString(); }
  static uint Pid(IntPtr h) { uint p; GetWindowThreadProcessId(h, out p); return p; }
  static string Proc(IntPtr h) { try { return Process.GetProcessById((int)Pid(h)).ProcessName; } catch { return ""; } }

  static bool Real(IntPtr h) {
    if (!IsWindowVisible(h) || own.Contains(Pid(h))) return false;
    if (Title(h).Length == 0) return false;
    int ex = GetWindowLong(h, -20);
    if ((ex & 0x80) != 0) return false;
    int cloaked; DwmGetWindowAttribute(h, 14, out cloaked, 4); if (cloaked != 0) return false;
    string c = Cls(h);
    if (c == "Progman" || c == "WorkerW" || c == "Shell_TrayWnd") return false;
    return true;
  }
  static List<IntPtr> Wins() { var l = new List<IntPtr>(); EnumWindows((h, x) => { if (Real(h)) l.Add(h); return true; }, IntPtr.Zero); return l; }
  static IntPtr Target(Dictionary<string, object> a) {
    object v; if (a.TryGetValue("hwnd", out v) && v != null) { var h = new IntPtr(Convert.ToInt64(v)); if (IsWindow(h)) return h; }
    var f = GetForegroundWindow();
    if (f != IntPtr.Zero && !own.Contains(Pid(f)) && Real(f)) return f;
    if (lastFg != IntPtr.Zero && IsWindow(lastFg) && !IsIconic(lastFg)) return lastFg;
    foreach (var h in Wins()) if (!IsIconic(h)) return h;
    return IntPtr.Zero;
  }
  static void Focus(IntPtr h) {
    if (h == IntPtr.Zero) return;
    if (IsIconic(h)) ShowWindow(h, 9);
    var f = GetForegroundWindow(); if (f == h) return;
    uint p; uint ft = GetWindowThreadProcessId(f, out p); uint me = GetCurrentThreadId();
    AttachThreadInput(me, ft, true); BringWindowToTop(h); SetForegroundWindow(h); AttachThreadInput(me, ft, false);
    if (GetForegroundWindow() != h) { Key(0x12, false); Key(0x12, true); SetForegroundWindow(h); }
    Thread.Sleep(120);
  }

  static void Move(int x, int y, int ms) {
    POINT p; GetCursorPos(out p);
    int n = Math.Max(1, ms / 12);
    for (int i = 1; i <= n; i++) {
      if (abort) return;
      double t = (double)i / n; t = t < .5 ? 4 * t * t * t : 1 - Math.Pow(-2 * t + 2, 3) / 2;
      SetCursorPos((int)(p.X + (x - p.X) * t), (int)(p.Y + (y - p.Y) * t));
      if (n > 1) Thread.Sleep(12);
    }
    SetCursorPos(x, y);
  }
  static void Click(string kind) {
    if (kind == "right") { mouse_event(8, 0, 0, 0, IntPtr.Zero); Thread.Sleep(40); mouse_event(16, 0, 0, 0, IntPtr.Zero); return; }
    int n = kind == "double" ? 2 : 1;
    for (int i = 0; i < n; i++) { mouse_event(2, 0, 0, 0, IntPtr.Zero); Thread.Sleep(40); mouse_event(4, 0, 0, 0, IntPtr.Zero); if (n > 1) Thread.Sleep(70); }
  }
  static void Key(ushort vk, bool up) {
    var i = new INPUT[1]; i[0].type = 1; i[0].u.k.vk = vk;
    uint f = up ? 2u : 0u;
    if ((vk >= 0x21 && vk <= 0x2E) || vk == 0x5B || vk == 0x5C) f |= 1;
    i[0].u.k.flags = f; SendInput(1, i, Marshal.SizeOf(typeof(INPUT)));
  }
  static ushort Vk(string k) {
    switch (k) {
      case "ctrl": case "control": return 0x11; case "shift": return 0x10; case "alt": return 0x12; case "win": case "meta": return 0x5B;
      case "enter": case "return": return 0x0D; case "esc": case "escape": return 0x1B; case "tab": return 0x09; case "space": return 0x20;
      case "backspace": return 0x08; case "delete": case "del": return 0x2E; case "up": return 0x26; case "down": return 0x28; case "left": return 0x25; case "right": return 0x27;
      case "home": return 0x24; case "end": return 0x23; case "pageup": return 0x21; case "pagedown": return 0x22;
      case "playpause": return 0xB3; case "next": return 0xB0; case "prev": return 0xB1; case "mute": return 0xAD;
      case "plus": return 0xBB; case "minus": return 0xBD; case "printscreen": return 0x2C;
    }
    if (k.Length == 1 && char.IsLetterOrDigit(k[0]) && k[0] < 128) return (ushort)char.ToUpper(k[0]);
    int fn; if (k.Length > 1 && k[0] == 'f' && int.TryParse(k.Substring(1), out fn) && fn >= 1 && fn <= 12) return (ushort)(0x6F + fn);
    throw new Exception("Неизвестная клавиша: " + k);
  }
  static void Combo(string combo) {
    var keys = new List<ushort>();
    foreach (var part in combo.ToLower().Split('+')) keys.Add(Vk(part.Trim()));
    foreach (var k in keys) { Key(k, false); Thread.Sleep(15); }
    for (int i = keys.Count - 1; i >= 0; i--) { Key(keys[i], true); Thread.Sleep(15); }
  }
  static void Type(string s) {
    foreach (char ch in s) {
      if (abort) return;
      if (ch == '\r') continue;
      if (ch == '\n') { Key(0x0D, false); Key(0x0D, true); continue; }
      var i = new INPUT[2];
      i[0].type = 1; i[0].u.k.scan = ch; i[0].u.k.flags = 4;
      i[1].type = 1; i[1].u.k.scan = ch; i[1].u.k.flags = 6;
      SendInput(2, i, Marshal.SizeOf(typeof(INPUT)));
      Thread.Sleep(6);
    }
  }

  static object Dev(int flow, Guid iid) {
    var e = (IMMDeviceEnumerator)new MMDeviceEnumeratorComObject();
    IMMDevice d; if (e.GetDefaultAudioEndpoint(flow, 1, out d) != 0 || d == null) return null;
    object o; d.Activate(ref iid, 23, IntPtr.Zero, out o); return o;
  }
  static IAudioEndpointVolume Vol(int flow) { return (IAudioEndpointVolume)Dev(flow, typeof(IAudioEndpointVolume).GUID); }

  static string Busy(string cap) {
    string root = @"Software\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore\" + cap;
    string found = "";
    foreach (var sub in new[] { root, root + @"\NonPackaged" }) {
      using (var k = Registry.CurrentUser.OpenSubKey(sub)) {
        if (k == null) continue;
        foreach (var n in k.GetSubKeyNames()) using (var c = k.OpenSubKey(n)) {
          if (c == null) continue;
          object st = c.GetValue("LastUsedTimeStart"), sp = c.GetValue("LastUsedTimeStop");
          if (st is long && sp is long && (long)st > 0 && (long)sp == 0) {
            string name = n.Contains("#") ? Path.GetFileNameWithoutExtension(n.Replace('#', '\\')) : n.Split('_')[0];
            if (name.ToLower().Contains("aether") || name.ToLower() == "electron") continue;
            found = name;
          }
        }
      }
    }
    return found;
  }

  static int Bright(int set) {
    try {
      if (set >= 0) {
        using (var s = new ManagementObjectSearcher(@"root\WMI", "SELECT * FROM WmiMonitorBrightnessMethods"))
          foreach (ManagementObject o in s.Get()) { o.InvokeMethod("WmiSetBrightness", new object[] { (uint)1, (byte)set }); return set; }
        return -1;
      }
      using (var s = new ManagementObjectSearcher(@"root\WMI", "SELECT * FROM WmiMonitorBrightness"))
        foreach (ManagementObject o in s.Get()) return Convert.ToInt32(o["CurrentBrightness"]);
    } catch { }
    return -1;
  }

  const string PERS = @"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize";
  static bool Dark() { return Convert.ToInt32(Registry.GetValue(@"HKEY_CURRENT_USER\" + PERS, "AppsUseLightTheme", 0)) == 0; }

  static object Elements(IntPtr h) {
    var list = new List<object>();
    var sw = Stopwatch.StartNew();
    int Wd = GetSystemMetrics(0), Ht = GetSystemMetrics(1);
    var roots = new List<IntPtr>(); if (h != IntPtr.Zero) roots.Add(h);
    var tray = FindWindow("Shell_TrayWnd", null); if (tray != IntPtr.Zero) roots.Add(tray);
    var seen = new HashSet<string>();
    var cond = new OrCondition(
      new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Button),
      new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Hyperlink),
      new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Edit),
      new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.MenuItem),
      new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.TabItem),
      new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.ListItem),
      new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.CheckBox),
      new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.RadioButton),
      new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.ComboBox),
      new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.TreeItem),
      new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.SplitButton),
      new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.DataItem),
      new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Text));
    var cr = new CacheRequest();
    cr.Add(AutomationElement.NameProperty); cr.Add(AutomationElement.BoundingRectangleProperty); cr.Add(AutomationElement.ControlTypeProperty);
    cr.Add(AutomationElement.AutomationIdProperty); cr.Add(AutomationElement.IsOffscreenProperty);
    foreach (var r in roots) {
      try {
        var root = AutomationElement.FromHandle(r);
        AutomationElementCollection all;
        using (cr.Activate()) all = root.FindAll(TreeScope.Descendants, cond);
        if (all.Count < 25 && r == h) { Thread.Sleep(700); using (cr.Activate()) all = root.FindAll(TreeScope.Descendants, cond); }
        foreach (AutomationElement e in all) {
          try {
            var c = e.Cached;
            if (c.IsOffscreen) continue;
            var b = c.BoundingRectangle;
            if (b.IsEmpty || b.Width < 4 || b.Height < 4) continue;
            int x = (int)(b.X + b.Width / 2), y = (int)(b.Y + b.Height / 2);
            if (x < 0 || y < 0 || x >= Wd || y >= Ht) continue;
            string t = c.ControlType.ProgrammaticName.Replace("ControlType.", "");
            string n = (c.Name ?? "").Replace("\n", " ").Replace("\r", " ").Trim();
            if (n.Length == 0) { if (t == "Edit" || t == "ComboBox") n = string.IsNullOrEmpty(c.AutomationId) ? "поле ввода" : c.AutomationId; else continue; }
            if (n.Length > 90) n = n.Substring(0, 90);
            string key = n + "|" + (x / 20) + "|" + (y / 20);
            if (!seen.Add(key)) continue;
            list.Add(D("n", n, "t", t, "x", x, "y", y, "w", (int)b.Width, "h", (int)b.Height));
            if (list.Count > 700) break;
          } catch { }
        }
      } catch { }
    }
    return D("title", h == IntPtr.Zero ? "" : Title(h), "proc", h == IntPtr.Zero ? "" : Proc(h), "hwnd", h.ToInt64(), "items", list, "ms", sw.ElapsedMilliseconds);
  }

  static string Shot(int scale, bool png) {
    int w = GetSystemMetrics(0), h = GetSystemMetrics(1);
    using (var bmp = new Bitmap(w, h, PixelFormat.Format24bppRgb)) {
      using (var g = Graphics.FromImage(bmp)) g.CopyFromScreen(0, 0, 0, 0, new Size(w, h));
      string file = Path.Combine(shots, "s" + DateTime.Now.Ticks + (png ? ".png" : ".jpg"));
      if (scale > 1) {
        using (var sm = new Bitmap(bmp, w / scale, h / scale)) sm.Save(file, ImageFormat.Jpeg);
      } else bmp.Save(file, png ? ImageFormat.Png : ImageFormat.Jpeg);
      return file;
    }
  }

  static object Run(string cmd, Dictionary<string, object> a) {
    int Wd = GetSystemMetrics(0), Ht = GetSystemMetrics(1);
    switch (cmd) {
      case "screen": { POINT p; GetCursorPos(out p); return D("w", Wd, "h", Ht, "x", p.X, "y", p.Y); }
      case "move": Move(Math.Max(0, Math.Min(Wd - 1, I(a, "x", 0))), Math.Max(0, Math.Min(Ht - 1, I(a, "y", 0))), I(a, "ms", 450)); return !abort;
      case "click": {
        if (a.ContainsKey("x")) Move(I(a, "x", 0), I(a, "y", 0), I(a, "ms", 450));
        if (abort) return false; Thread.Sleep(60); Click(S(a, "kind")); return true;
      }
      case "scroll": mouse_event(0x800, 0, 0, I(a, "d", -360), IntPtr.Zero); return true;
      case "circle": {
        POINT p; GetCursorPos(out p); int r = I(a, "r", 120);
        for (int i = 0; i <= 90 && !abort; i++) { double t = i * Math.PI * 2 / 90; SetCursorPos(p.X + (int)(Math.Cos(t) * r - r), p.Y + (int)(Math.Sin(t) * r)); Thread.Sleep(12); }
        return !abort;
      }
      case "keys": Combo(S(a, "k")); return true;
      case "type": if (own.Contains(Pid(GetForegroundWindow()))) throw new Exception("Не удалось переключиться на окно для ввода."); Type(S(a, "text")); return !abort;
      case "windows": {
        var l = new List<object>();
        foreach (var h in Wins()) { RECT r; GetWindowRect(h, out r); l.Add(D("hwnd", h.ToInt64(), "title", Title(h), "proc", Proc(h), "min", IsIconic(h))); }
        return l;
      }
      case "target": { var h = Target(a); return D("hwnd", h.ToInt64(), "title", Title(h), "proc", Proc(h)); }
      case "win": {
        var h = Target(a); if (h == IntPtr.Zero) return false;
        switch (S(a, "op")) {
          case "focus": Focus(h); break;
          case "min": ShowWindow(h, 6); break;
          case "max": Focus(h); ShowWindow(h, 3); break;
          case "restore": ShowWindow(h, 9); break;
          case "close": PostMessage(h, 0x10, IntPtr.Zero, IntPtr.Zero); break;
          case "left": Focus(h); Combo("win+left"); break;
          case "right": Focus(h); Combo("win+right"); break;
        }
        return Title(h);
      }
      case "elements": return Elements(Target(a));
      case "vol": {
        int flow = I(a, "flow", 0); var v = Vol(flow); if (v == null) return null;
        if (a.ContainsKey("v")) { v.SetMasterVolumeLevelScalar(Math.Max(0, Math.Min(100, I(a, "v", 0))) / 100f, Guid.Empty); v.SetMute(false, Guid.Empty); }
        if (a.ContainsKey("mute")) v.SetMute(B(a, "mute"), Guid.Empty);
        float l; bool m; v.GetMasterVolumeLevelScalar(out l); v.GetMute(out m);
        return D("v", (int)Math.Round(l * 100), "mute", m);
      }
      case "peak": { var m = (IAudioMeterInformation)Dev(0, typeof(IAudioMeterInformation).GUID); float p = 0; if (m != null) m.GetPeakValue(out p); return p; }
      case "bright": return Bright(I(a, "v", -1));
      case "theme": {
        bool dark = !Dark();
        using (var k = Registry.CurrentUser.CreateSubKey(PERS)) { k.SetValue("AppsUseLightTheme", dark ? 0 : 1); k.SetValue("SystemUsesLightTheme", dark ? 0 : 1); }
        IntPtr r; SendMessageTimeout(new IntPtr(0xffff), 0x1A, IntPtr.Zero, "ImmersiveColorSet", 2, 500, out r);
        return dark;
      }
      case "status": {
        SPS s; GetSystemPowerStatus(out s);
        string net = "", vpn = "";
        foreach (var ni in NetworkInterface.GetAllNetworkInterfaces()) {
          if (ni.OperationalStatus != OperationalStatus.Up) continue;
          string dsc = (ni.Description + " " + ni.Name).ToLower();
          if (dsc.Contains("vpn") || dsc.Contains("wireguard") || dsc.Contains("wintun") || dsc.Contains("tap-windows") || dsc.Contains("amnezia") || dsc.Contains("outline") || dsc.Contains("sing-tun") || dsc.Contains("happ") || dsc.Contains("xray") || dsc.Contains("clash") || ni.NetworkInterfaceType == NetworkInterfaceType.Ppp) vpn = ni.Name;
          else if (ni.NetworkInterfaceType == NetworkInterfaceType.Wireless80211 && ni.GetIPProperties().GatewayAddresses.Count > 0) net = "wifi";
          else if (net == "" && ni.NetworkInterfaceType == NetworkInterfaceType.Ethernet && ni.GetIPProperties().GatewayAddresses.Count > 0) net = "eth";
        }
        return D("mic", Busy("microphone"), "cam", Busy("webcam"), "dark", Dark(), "net", net, "vpn", vpn, "online", NetworkInterface.GetIsNetworkAvailable(),
          "battery", (s.Flag & 128) != 0 || s.Pct > 100 ? -1 : s.Pct, "charging", s.AC == 1);
      }
      case "clipseq": return GetClipboardSequenceNumber();
      case "shot": return Shot(I(a, "scale", 1), B(a, "png"));
      case "lock": return LockWorkStation();
      case "sleep": return SetSuspendState(false, false, false);
      case "top": SetWindowPos(new IntPtr(Convert.ToInt64(a["hwnd"])), new IntPtr(-1), 0, 0, 0, 0, 0x13); return true;
      case "own": own.Add((uint)I(a, "pid", 0)); return true;
    }
    throw new Exception("unknown " + cmd);
  }

  [MTAThread]
  static void Main(string[] args) {
    try { if (!SetProcessDpiAwarenessContext(new IntPtr(-4))) SetProcessDPIAware(); } catch { SetProcessDPIAware(); }
    J.MaxJsonLength = int.MaxValue;
    if (args.Length > 0) own.Add(uint.Parse(args[0]));
    shots = Path.Combine(Path.GetTempPath(), "aether-shots"); Directory.CreateDirectory(shots);
    foreach (var f in Directory.GetFiles(shots)) try { File.Delete(f); } catch { }
    W = new StreamWriter(Console.OpenStandardOutput(), new UTF8Encoding(false));
    var R = new StreamReader(Console.OpenStandardInput(), new UTF8Encoding(false));
    var watch = new Thread(() => {
      uint seq = GetClipboardSequenceNumber();
      while (true) {
        var f = GetForegroundWindow();
        if (f != IntPtr.Zero && f != lastFg && Real(f)) lastFg = f;
        uint s = GetClipboardSequenceNumber();
        if (s != seq) { seq = s; Thread.Sleep(150); Emit(D("ev", "clip")); }
        Thread.Sleep(250);
      }
    }); watch.IsBackground = true; watch.Start();
    Emit(D("ev", "ready"));
    string line;
    while ((line = R.ReadLine()) != null) {
      if (line.Trim().Length == 0) continue;
      var msg = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(line);
      object id = msg["id"]; string cmd = (string)msg["cmd"];
      var a = msg.ContainsKey("a") && msg["a"] != null ? (Dictionary<string, object>)msg["a"] : new Dictionary<string, object>();
      if (cmd == "abort") { abort = true; Emit(D("id", id, "r", true)); continue; }
      if (cmd == "reset") { abort = false; Emit(D("id", id, "r", true)); continue; }
      var th = new Thread(() => {
        try { Emit(D("id", id, "r", Run(cmd, a))); }
        catch (Exception e) { Emit(D("id", id, "e", e.Message)); }
      });
      th.IsBackground = true; th.Start();
    }
  }
}
