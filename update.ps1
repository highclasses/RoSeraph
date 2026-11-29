# RoSeraph updater. Downloads the newest RoSeraph from GitHub into the RoSeraph folder Brave loads
# (the folder named in %LOCALAPPDATA%\RoSeraph\folder.txt, else %LOCALAPPDATA%\RoSeraph\extension) when there's a
# newer version. RoSeraph notices the new files within a minute and reloads itself.
# install.ps1 sets this up to run every hour; you can also run it by hand.
$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

$Repo = "highclasses/RoSeraph"
$Branch = "main"
$Root = Join-Path $env:LOCALAPPDATA "RoSeraph"
$Ext = Join-Path $Root "extension"
$FolderFile = Join-Path $Root "folder.txt"
if (Test-Path $FolderFile) {
    $named = (Get-Content $FolderFile -Raw).Trim()
    if ($named) { $Ext = $named }
}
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

    # Safety: the copy below makes the folder match RoSeraph exactly (it deletes anything else in it), so only
    # ever touch an empty folder or one that already holds RoSeraph, and never a git working copy.
    if (Test-Path $Ext) {
        if (Test-Path (Join-Path $Ext ".git")) { throw "$Ext is a git working copy; not touching it" }
        $hasFiles = [bool](Get-ChildItem $Ext -Force | Select-Object -First 1)
        $isRoSeraph = $false
        if (Test-Path $localManifest) { try { $isRoSeraph = (Get-Content $localManifest -Raw | ConvertFrom-Json).name -eq "RoSeraph" } catch {} }
        if ($hasFiles -and -not $isRoSeraph) { throw "$Ext doesn't look like a RoSeraph folder; not touching it" }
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
    # Keep this updater current too (it lives outside the extension folder).
    $newUpdater = Join-Path $src.FullName "update.ps1"
    if ((Test-Path $newUpdater) -and $PSCommandPath -and ($PSCommandPath -ne $newUpdater)) { Copy-Item $newUpdater $PSCommandPath -Force }

    if ($local) { Write-Log "Updated $local -> $remote in $Ext" } else { Write-Log "Installed $remote in $Ext" }
}
catch {
    Write-Log "Update failed: $($_.Exception.Message)"
    exit 1
}
finally {
    if ($tmp) { Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue }
}
