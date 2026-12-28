# Bộ cài 1 lệnh cho video-skills-suite (Windows PowerShell)
#   powershell -ExecutionPolicy Bypass -File <đường-dẫn>\video-skills-suite\install.ps1 [--workspace D:\Du-an] [--yes] [...]
# 1) Kiểm tra Node >= 18 — thiếu thì tự cài Node LTS bằng winget (OpenJS.NodeJS.LTS)
# 2) Chạy install.mjs (tự cài ffmpeg/Python/pip, nối skill, sinh AGENTS.md/CLAUDE.md, npm install, doctor)
param(
  [Parameter(ValueFromRemainingArguments = $true)]
  [string[]]$ForwardArgs
)
$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path

function Get-NodeMajor {
  try {
    $v = (& node -v) 2>$null
    if ($v -match '^v(\d+)') { return [int]$Matches[1] }
  } catch {}
  return 0
}

function Update-SessionPath {
  $machine = [Environment]::GetEnvironmentVariable('Path', 'Machine')
  $user = [Environment]::GetEnvironmentVariable('Path', 'User')
  $env:Path = "$machine;$user"
}

$major = Get-NodeMajor
if ($major -lt 18) {
  Write-Host "[bootstrap] Chưa có Node.js >= 18 (hiện: $major) — đang cài Node LTS..."
  if (Get-Command winget -ErrorAction SilentlyContinue) {
    winget install -e --id OpenJS.NodeJS.LTS --source winget --accept-package-agreements --accept-source-agreements
    Update-SessionPath
    $nodeDir = Join-Path $env:ProgramFiles 'nodejs'
    if ((Test-Path (Join-Path $nodeDir 'node.exe')) -and ($env:Path -notlike "*$nodeDir*")) { $env:Path = "$nodeDir;$env:Path" }
  } else {
    Write-Host "[bootstrap] Không có winget. Hãy cài Node LTS tại https://nodejs.org rồi chạy lại install.cmd"
    exit 1
  }
  $major = Get-NodeMajor
  if ($major -lt 18) {
    Write-Host "[bootstrap] Cài Node xong nhưng terminal chưa nhận PATH. Mở terminal mới rồi chạy lại install.cmd"
    exit 1
  }
}
# setup.cmd gọi với --setup đứng đầu: chạy lệnh đầu vào (cài hoặc cập nhật), không thì chạy thẳng install.mjs
$entry = "install.mjs"
if ($ForwardArgs -and $ForwardArgs.Count -gt 0 -and $ForwardArgs[0] -eq "--setup") {
  $entry = "scripts\setup.mjs"
  $ForwardArgs = @($ForwardArgs | Select-Object -Skip 1)
}
Write-Host "[bootstrap] Node v$major OK — chạy $entry..."
node (Join-Path $ScriptDir $entry) @ForwardArgs
exit $LASTEXITCODE
