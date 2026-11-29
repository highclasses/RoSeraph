# RoSeraph installer. Downloads RoSeraph and keeps it up to date (checks GitHub every hour).
# Run this in PowerShell (no admin needed):
#   irm https://raw.githubusercontent.com/highclasses/RoSeraph/main/install.ps1 | iex
#
# Already have RoSeraph loaded in Brave from a folder? It finds that folder and updates it in place, so your
# settings, pins and starred players stay (Brave ties them to the folder).
$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

$Repo = "highclasses/RoSeraph"
$Root = Join-Path $env:LOCALAPPDATA "RoSeraph"
$Ext = Join-Path $Root "extension"
$Updater = Join-Path $Root "update.ps1"
$FolderFile = Join-Path $Root "folder.txt"
$Task = "RoSeraph updater"

# Folders Brave loads RoSeraph from as an unpacked extension (read from Brave's profile settings).
# Skips git working copies, which are someone's development folder, not an install.
function Find-LoadedRoSeraph {
    $found = New-Object System.Collections.Generic.List[string]
    $data = Join-Path $env:LOCALAPPDATA "BraveSoftware\Brave-Browser\User Data"
    if (-not (Test-Path $data)) { return $found }
    foreach ($prof in Get-ChildItem $data -Directory -ErrorAction SilentlyContinue) {
        foreach ($name in "Secure Preferences", "Preferences") {
            $file = Join-Path $prof.FullName $name
            if (-not (Test-Path $file)) { continue }
            $text = Get-Content $file -Raw -Encoding UTF8 -ErrorAction SilentlyContinue
            if (-not $text) { continue }
            foreach ($m in [regex]::Matches($text, '"path":"((?:[^"\\]|\\.)+)"')) {
                $path = $null
                try { $path = ('"' + $m.Groups[1].Value + '"' | ConvertFrom-Json) } catch { continue }
                if (-not $path -or -not [IO.Path]::IsPathRooted($path)) { continue }
                $manifest = Join-Path $path "manifest.json"
                if (-not (Test-Path $manifest) -or (Test-Path (Join-Path $path ".git"))) { continue }
                try {
                    if ((Get-Content $manifest -Raw | ConvertFrom-Json).name -eq "RoSeraph") {
                        $full = (Resolve-Path $path).Path.TrimEnd("\")
                        if (-not $found.Contains($full)) { $found.Add($full) }
                    }
                } catch {}
            }
        }
    }
    return $found
}

Write-Host "Installing RoSeraph..." -ForegroundColor Cyan
New-Item -ItemType Directory -Force $Root | Out-Null

$existing = @(Find-LoadedRoSeraph)
$inPlace = $existing.Count -gt 0
if ($inPlace) {
    $Ext = $existing[0]
    Write-Host "Found your RoSeraph in $Ext. Updating that folder, so your settings and pins stay."
    if ($existing.Count -gt 1) { Write-Host "(Brave also loads RoSeraph from: $($existing[1..($existing.Count - 1)] -join ', '). Only the first is kept up to date.)" -ForegroundColor DarkYellow }
    Set-Content -Path $FolderFile -Value $Ext -Encoding UTF8
}
else {
    Remove-Item $FolderFile -ErrorAction SilentlyContinue
}

# 1. The updater lives next to the extension folder (not inside it, so an update never overwrites it mid-run).
Invoke-WebRequest "https://raw.githubusercontent.com/$Repo/main/update.ps1" -OutFile $Updater -UseBasicParsing

# 2. Download RoSeraph now.
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File $Updater
if ($LASTEXITCODE -ne 0 -or -not (Test-Path (Join-Path $Ext "manifest.json"))) {
    Write-Host "The download failed. Check your internet connection and run this again (details in $Root\update.log)." -ForegroundColor Red
    return
}

# 3. Check for updates every hour while you're logged in, with no window popping up.
#    If the PC was off at the time, it runs as soon as it can.
$psArgs = "-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$Updater`""
$action = New-ScheduledTaskAction -Execute "conhost.exe" -Argument "--headless powershell.exe $psArgs"
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(2) -RepetitionInterval (New-TimeSpan -Hours 1)
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 10)
Register-ScheduledTask -TaskName $Task -Action $action -Trigger $trigger -Settings $settings -Description "Keeps the RoSeraph browser extension up to date from GitHub." -Force | Out-Null

Write-Host ""
Write-Host "RoSeraph is up to date and will update itself from now on." -ForegroundColor Green
Write-Host ""
if ($inPlace) {
    Write-Host "One last step, in Brave (only this once):"
    Write-Host "  Go to brave://extensions and press the reload arrow on RoSeraph, then refresh your Roblox tabs."
    Write-Host "  After that, new versions load by themselves."
}
else {
    Set-Clipboard -Value $Ext
    Write-Host "One last step, in Brave (only once):"
    Write-Host "  1. Go to brave://extensions"
    Write-Host "  2. Turn on 'Developer mode' (top right)"
    Write-Host "  3. Click 'Load unpacked' and choose this folder (already copied, just paste it):"
    Write-Host "     $Ext" -ForegroundColor Yellow
}
Write-Host ""
Write-Host "Updates arrive within an hour of being published. RoSeraph reloads itself and tells you."
