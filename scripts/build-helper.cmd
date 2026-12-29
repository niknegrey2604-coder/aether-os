@echo off
cd /d %~dp0..
set FW=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319
"%FW%\csc.exe" /nologo /codepage:65001 /platform:x64 /optimize /out:electron\aether-helper.exe /r:System.Web.Extensions.dll /r:System.Management.dll /r:System.Drawing.dll "/r:%FW%\WPF\UIAutomationClient.dll" "/r:%FW%\WPF\UIAutomationTypes.dll" "/r:%FW%\WPF\WindowsBase.dll" native\Helper.cs
