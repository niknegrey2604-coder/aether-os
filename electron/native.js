const { spawn } = require("child_process");
const readline = require("readline");
const path = require("path");

const unpack = (p) => p.replace("app.asar" + path.sep, "app.asar.unpacked" + path.sep);

function rpc(file, args, onEvent, log) {
  let child = null, seq = 0, dead = false;
  const pending = new Map();
  function start() {
    child = spawn(file, args, { windowsHide: true });
    readline.createInterface({ input: child.stdout }).on("line", (line) => {
      let m; try { m = JSON.parse(line.replace(/^\uFEFF/, "")); } catch { return; }
      if (m.ev) return onEvent && onEvent(m.ev);
      const p = pending.get(m.id); if (!p) return;
      pending.delete(m.id); clearTimeout(p.t);
      m.e ? p.rej(new Error(m.e)) : p.res(m.r);
    });
    child.stderr.on("data", (d) => log && log("native: " + d));
    child.on("error", (e) => log && log("native spawn: " + e.message));
    child.on("exit", () => {
      for (const p of pending.values()) { clearTimeout(p.t); p.rej(new Error("helper exited")); }
      pending.clear(); child = null;
      if (!dead) setTimeout(start, 2000);
    });
  }
  start();
  return {
    call(cmd, a = {}, timeout = 15000) {
      return new Promise((res, rej) => {
        if (!child) return rej(new Error("Системный модуль недоступен"));
        const id = ++seq;
        const t = setTimeout(() => { pending.delete(id); rej(new Error("timeout " + cmd)); }, timeout);
        pending.set(id, { res, rej, t });
        child.stdin.write(JSON.stringify({ id, cmd, a }) + "\n");
      });
    },
    stop() { dead = true; if (child) child.kill(); }
  };
}

const MEDIA = `
$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'
$in = New-Object IO.StreamReader([Console]::OpenStandardInput(), (New-Object Text.UTF8Encoding $false))
$out = New-Object IO.StreamWriter([Console]::OpenStandardOutput(), (New-Object Text.UTF8Encoding $false)); $out.AutoFlush=$true
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$g = ([System.WindowsRuntimeSystemExtensions].GetMethods() | ? { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
function A($t,$r){ $n=$g.MakeGenericMethod($r).Invoke($null,@($t)); $n.Wait(5000)|Out-Null; $n.Result }
[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime]|Out-Null
[Windows.Storage.Streams.IRandomAccessStreamWithContentType,Windows.Storage.Streams,ContentType=WindowsRuntime]|Out-Null
[Windows.Devices.Radios.Radio,Windows.System.Devices,ContentType=WindowsRuntime]|Out-Null
[Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime]|Out-Null
[Windows.Graphics.Imaging.BitmapDecoder,Windows.Foundation,ContentType=WindowsRuntime]|Out-Null
[Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime]|Out-Null
[Windows.Globalization.Language,Windows.Foundation,ContentType=WindowsRuntime]|Out-Null
$mgr = A ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
$asStream = [System.IO.WindowsRuntimeStreamExtensions].GetMethod('AsStreamForRead',[type[]]@([Windows.Storage.Streams.IInputStream]))
$lastKey=''; $art=''
function Sess { $all=@($mgr.GetSessions()); $p=$all | ? { [string]$_.GetPlaybackInfo().PlaybackStatus -eq 'Playing' } | select -First 1; if($p){$p}else{$mgr.GetCurrentSession()} }
function Radios { A ([Windows.Devices.Radios.Radio]::RequestAccessAsync()) ([Windows.Devices.Radios.RadioAccessStatus]) | Out-Null; @(A ([Windows.Devices.Radios.Radio]::GetRadiosAsync()) ([System.Collections.Generic.IReadOnlyList[Windows.Devices.Radios.Radio]])) }
while(($line=$in.ReadLine()) -ne $null){
  $m=$line|ConvertFrom-Json; $r=$null; $e=$null
  try { switch($m.cmd){
    'media' { $s=Sess; if(-not $s){$r=@{playing=$false;title=''};break}
      $p=A ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
      $play=[string]$s.GetPlaybackInfo().PlaybackStatus -eq 'Playing'; $tl=$s.GetTimelineProperties()
      $pos=$tl.Position.TotalSeconds; $dur=$tl.EndTime.TotalSeconds
      if($play -and $dur -gt 0){ $d=([DateTimeOffset]::Now-$tl.LastUpdatedTime).TotalSeconds; if($d -gt 0 -and $d -lt 36000){$pos=[Math]::Min($dur,$pos+$d)} }
      $key="$($p.Title)|$($p.Artist)|$($s.SourceAppUserModelId)"
      if($key -ne $lastKey -or (-not $art -and $p.Thumbnail)){ $lastKey=$key; $art=''
        if($p.Thumbnail){ try{ $st=A ($p.Thumbnail.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType]); $ns=$asStream.Invoke($null,@($st)); $ms=New-Object IO.MemoryStream; $ns.CopyTo($ms); $art='data:image/jpeg;base64,'+[Convert]::ToBase64String($ms.ToArray()); $ns.Dispose() }catch{} } }
      $r=@{playing=$play;title=[string]$p.Title;artist=[string]$p.Artist;app=[string]$s.SourceAppUserModelId;position=$pos;duration=$dur;key=$key}
      if($m.a.key -ne $key -or ($m.a.noart -and $art)){ $r.art=$art } }
    'mcmd' { $s=Sess; if(-not $s){$r=$false;break}
      switch($m.a.c){ 'play'{$o=$s.TryPlayAsync()} 'pause'{$o=$s.TryPauseAsync()} 'next'{$o=$s.TrySkipNextAsync()} 'prev'{$o=$s.TrySkipPreviousAsync()} 'seek'{$o=$s.TryChangePlaybackPositionAsync([long]($m.a.t*10000000))} default{$o=$s.TryTogglePlayPauseAsync()} }
      $r=A $o ([bool]) }
    'radios' { $r=@{}; foreach($x in (Radios)){ $r[[string]$x.Kind]=([string]$x.State -eq 'On') } }
    'radio' { foreach($x in (Radios)){ if([string]$x.Kind -eq $m.a.k){ $st= if([string]$x.State -eq 'On'){'Off'}else{'On'}; $r=[string](A ($x.SetStateAsync($st)) ([Windows.Devices.Radios.RadioAccessStatus])) } } }
    'ocr' { $f=A ([Windows.Storage.StorageFile]::GetFileFromPathAsync($m.a.f)) ([Windows.Storage.StorageFile])
      $st=A ($f.OpenAsync('Read')) ([Windows.Storage.Streams.IRandomAccessStream])
      $dec=A ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($st)) ([Windows.Graphics.Imaging.BitmapDecoder])
      $bmp=A ($dec.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
      $lines=@()
      foreach($code in @('ru','en-US')){
        $lang=New-Object Windows.Globalization.Language $code
        if(-not [Windows.Media.Ocr.OcrEngine]::IsLanguageSupported($lang)){ continue }
        $eng=[Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($lang)
        if(-not $eng){ continue }
        $res=A ($eng.RecognizeAsync($bmp)) ([Windows.Media.Ocr.OcrResult])
        foreach($l in $res.Lines){ $ws=@($l.Words); if(-not $ws.Count){ continue }; $a=$ws[0].BoundingRect; $b=$ws[-1].BoundingRect; $x0=[int]$a.X; $y0=[int]$a.Y; $x1=[int]($b.X+$b.Width); $y1=[int]([Math]::Max($a.Y+$a.Height,$b.Y+$b.Height)); $lines += @{n=$l.Text;t='Ocr';x=[int](($x0+$x1)/2);y=[int](($y0+$y1)/2);x0=$x0;y0=$y0;w=[Math]::Max(8,$x1-$x0);h=[Math]::Max(8,$y1-$y0)} }
      }
      if(-not $lines.Count){ $eng=[Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages(); $res=A ($eng.RecognizeAsync($bmp)) ([Windows.Media.Ocr.OcrResult]); foreach($l in $res.Lines){ $ws=@($l.Words); $a=$ws[0].BoundingRect; $b=$ws[-1].BoundingRect; $lines += @{n=$l.Text;t='Ocr';x=[int](($a.X+$b.X+$b.Width)/2);y=[int]($a.Y+$a.Height/2);x0=[int]$a.X;y0=[int]$a.Y;w=40;h=16} } }
      $r=@($lines | Sort-Object { $_.y0 }, { $_.x0 })
      $st.Dispose() }
    'apps' { $r=@(Get-StartApps | % { @{n=$_.Name;id=$_.AppID} }) }
  } } catch { $e=$_.Exception.Message }
  $o=@{id=$m.id;r=$r}; if($e){$o.e=$e}
  $out.WriteLine(($o|ConvertTo-Json -Compress -Depth 5))
}`;

module.exports = {
  unpack,
  helper: (onEvent, log) => rpc(unpack(path.join(__dirname, "aether-helper.exe")), [String(process.pid)], onEvent, log),
  media: (log) => rpc("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-EncodedCommand", Buffer.from(MEDIA, "utf16le").toString("base64")], null, log)
};
