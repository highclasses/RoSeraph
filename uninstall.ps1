# RoSeraph uninstaller: stops the hourly updates and deletes the downloaded files.
# Remove the extension in Brave first (brave://extensions -> RoSeraph -> Remove), then run:
#   irm https://raw.githubusercontent.com/highclasses/RoSeraph/main/uninstall.ps1 | iex
$Root = Join-Path $env:LOCALAPPDATA "RoSeraph"
Unregister-ScheduledTask -TaskName "RoSeraph updater" -Confirm:$false -ErrorAction SilentlyContinue
if (Test-Path (Join-Path $Root "extension\manifest.json")) { Remove-Item $Root -Recurse -Force }
Write-Host "RoSeraph's updater and files are removed." -ForegroundColor Green
