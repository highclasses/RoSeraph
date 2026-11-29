# RoSeraph updater. Downloads the newest RoSeraph from GitHub into %LOCALAPPDATA%\RoSeraph\extension
# when there's a newer version. RoSeraph notices the new files within a minute and reloads itself.
# install.ps1 sets this up to run every hour; you can also run it by hand.
$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

$Repo = "highclasses/RoSeraph"
$Branch = "main"
$Root = Join-Path $env:LOCALAPPDATA "RoSeraph"
$Ext = Join-Path $Root "extension"
$Log = Join-Path $Root "update.log"
$tmp = $null

function Write-Log($msg) {
    New-Item -ItemType Directory -Force $Root | Out-Null
    "$(Get-Date -Format s)  $msg" | Add-Content -Path $Log -Encoding utf8
    # Keep the log short.
    $lines = Get-Content $Log -ErrorAction SilentlyContinue
    if ($lines.Count -gt 200) { $lines | Select-Object -Last 100 | Set-Content -Path $Log -Encoding utf8 }
    Write-Host $msg
}

try {
    # Cheap check first: compare the version on GitHub with the installed one.
    $raw = (Invoke-WebRequest "https://raw.githubusercontent.com/$Repo/$Branch/manifest.json" -UseBasicParsing -Headers @{ "Cache-Control" = "no-cache" }).Content
    $remote = ($raw | ConvertFrom-Json).version
    $localManifest = Join-Path $Ext "manifest.json"
    $local = $null
    if (Test-Path $localManifest) { $local = (Get-Content $localManifest -Raw | ConvertFrom-Json).version }
    if ($local -and ([version]$remote -le [version]$local)) {
        Write-Log "Up to date ($local)"
        return
    }

    $tmp = Join-Path $env:TEMP ("roseraph-" + [guid]::NewGuid())
    New-Item -ItemType Directory $tmp | Out-Null
    $zip = Join-Path $tmp "roseraph.zip"
    Invoke-WebRequest "https://github.com/$Repo/archive/refs/heads/$Branch.zip" -OutFile $zip -UseBasicParsing
    Expand-Archive -Path $zip -DestinationPath (Join-Path $tmp "x")
    $src = Get-ChildItem (Join-Path $tmp "x") -Directory | Select-Object -First 1
    if (-not $src -or -not (Test-Path (Join-Path $src.FullName "manifest.json"))) { throw "the download has no manifest.json" }

    # Everything except manifest.json first, then the manifest: RoSeraph reloads when the manifest's version
    # changes, so by then every other file is already in place.
    New-Item -ItemType Directory -Force $Ext | Out-Null
    robocopy $src.FullName $Ext /MIR /XF manifest.json /R:2 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Null
    if ($LASTEXITCODE -ge 8) { throw "copying the files failed (robocopy $LASTEXITCODE)" }
    Copy-Item (Join-Path $src.FullName "manifest.json") $localManifest -Force

    if ($local) { Write-Log "Updated $local -> $remote" } else { Write-Log "Installed $remote" }
}
catch {
    Write-Log "Update failed: $($_.Exception.Message)"
    exit 1
}
finally {
    if ($tmp) { Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue }
}
