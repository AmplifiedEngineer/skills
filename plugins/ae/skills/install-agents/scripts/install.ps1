# Copies the ae Codex agents into Codex's agent folder. A file that differs from the shipped copy is
# kept unless -Force is given, so a user's own edits are not replaced by accident.
# Runs on Windows PowerShell 5.1 and PowerShell 7.
[CmdletBinding()]
param([switch]$Force)

$ErrorActionPreference = 'Stop'

$source = Join-Path (Join-Path $PSScriptRoot '..') 'agents'
$codexHome = if ($env:CODEX_HOME) { $env:CODEX_HOME } else { Join-Path $HOME '.codex' }
$dest = Join-Path $codexHome 'agents'
New-Item -ItemType Directory -Force -Path $dest | Out-Null

$status = 0
foreach ($file in Get-ChildItem -Path $source -Filter '*.toml') {
    $target = Join-Path $dest $file.Name
    $differs = (Test-Path $target) -and ((Get-FileHash $file.FullName).Hash -ne (Get-FileHash $target).Hash)
    if ($differs -and -not $Force) {
        [Console]::Error.WriteLine("refused: $target differs from the shipped agent. Run with -Force to replace it.")
        $status = 1
        continue
    }
    Copy-Item -Path $file.FullName -Destination $target -Force
    Write-Output "installed: $target"
}
exit $status
