# RoSeraph uninstaller: stops the hourly updates and deletes the updater (and RoSeraph's own download folder).
# Remove the extension in Brave first (brave://extensions -> RoSeraph -> Remove), then run:
#   irm https://raw.githubusercontent.com/highclasses/RoSeraph/main/uninstall.ps1 | iex
$Root = Join-Path $env:LOCALAPPDATA "RoSeraph"
Unregister-ScheduledTask -TaskName "RoSeraph updater" -Confirm:$false -ErrorAction SilentlyContinue
$kept = $null
$folderFile = Join-Path $Root "folder.txt"
if (Test-Path $folderFile) { $kept = (Get-Content $folderFile -Raw).Trim() }
if ((Test-Path (Join-Path $Root "update.ps1")) -or (Test-Path (Join-Path $Root "extension\manifest.json"))) { Remove-Item $Root -Recurse -Force }
Write-Host "RoSeraph's updater is removed." -ForegroundColor Green
if ($kept) { Write-Host "Your own RoSeraph folder was left alone: $kept (delete it yourself if you don't need it)." }
