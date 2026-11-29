# RoSeraph installer. Downloads RoSeraph and keeps it up to date (checks GitHub every hour).
# Run this in PowerShell (no admin needed):
#   irm https://raw.githubusercontent.com/highclasses/RoSeraph/main/install.ps1 | iex
$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

$Repo = "highclasses/RoSeraph"
$Root = Join-Path $env:LOCALAPPDATA "RoSeraph"
$Ext = Join-Path $Root "extension"
$Updater = Join-Path $Root "update.ps1"
$Task = "RoSeraph updater"

Write-Host "Installing RoSeraph..." -ForegroundColor Cyan
New-Item -ItemType Directory -Force $Root | Out-Null

# 1. The updater lives next to the extension folder (not inside it, so an update never overwrites it mid-run).
Invoke-WebRequest "https://raw.githubusercontent.com/$Repo/main/update.ps1" -OutFile $Updater -UseBasicParsing

# 2. Download RoSeraph now.
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File $Updater
if ($LASTEXITCODE -ne 0 -or -not (Test-Path (Join-Path $Ext "manifest.json"))) {
    Write-Host "The download failed. Check your internet connection and run this again." -ForegroundColor Red
    return
}

# 3. Check for updates every hour while you're logged in, with no window popping up.
#    If the PC was off at the time, it runs as soon as it can.
$psArgs = "-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$Updater`""
$action = New-ScheduledTaskAction -Execute "conhost.exe" -Argument "--headless powershell.exe $psArgs"
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(2) -RepetitionInterval (New-TimeSpan -Hours 1)
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 10)
Register-ScheduledTask -TaskName $Task -Action $action -Trigger $trigger -Settings $settings -Description "Keeps the RoSeraph browser extension up to date from GitHub." -Force | Out-Null

Set-Clipboard -Value $Ext
Write-Host ""
Write-Host "RoSeraph is downloaded and will update itself." -ForegroundColor Green
Write-Host ""
Write-Host "One last step, in Brave (only once):"
Write-Host "  1. Go to brave://extensions"
Write-Host "  2. Turn on 'Developer mode' (top right)"
Write-Host "  3. Click 'Load unpacked' and choose this folder (already copied, just paste it):"
Write-Host "     $Ext" -ForegroundColor Yellow
Write-Host ""
Write-Host "Updates arrive within an hour of being published. RoSeraph reloads itself and tells you."
