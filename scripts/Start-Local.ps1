# Starts LIFEOS locally and preserves its database volume. Compatible with per-user Docker Desktop installs.
$ErrorActionPreference = 'Stop'
$projectDirectory = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$dockerCommand = Get-Command docker -ErrorAction SilentlyContinue
$dockerPath = if ($dockerCommand) { $dockerCommand.Source } else { $null }
if (-not $dockerPath) {
    foreach ($candidate in @(
        (Join-Path $env:LOCALAPPDATA 'Programs\DockerDesktop\resources\bin\docker.exe'),
        (Join-Path $env:ProgramFiles 'Docker\Docker\resources\bin\docker.exe')
    )) {
        if (Test-Path -LiteralPath $candidate) { $dockerPath = $candidate; break }
    }
}
if (-not $dockerPath) { throw 'Docker Desktop was not found. Install it and finish its setup first.' }
$env:PATH = (Split-Path $dockerPath) + [IO.Path]::PathSeparator + $env:PATH
& $dockerPath info --format '{{.ServerVersion}}' 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Docker Engine is not ready. Start Docker Desktop, then run this script again.' }

function New-LocalSecret {
    $bytes = New-Object byte[] 32
    $generator = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $generator.GetBytes($bytes) } finally { $generator.Dispose() }
    return -join ($bytes | ForEach-Object { $_.ToString('x2') })
}
$environmentFile = Join-Path $projectDirectory '.env'
if (-not (Test-Path -LiteralPath $environmentFile)) {
    $configuration = [IO.File]::ReadAllText((Join-Path $projectDirectory '.env.example'))
    $configuration = $configuration.Replace('POSTGRES_ADMIN_PASSWORD=', ('POSTGRES_ADMIN_PASSWORD=' + (New-LocalSecret)))
    $configuration = $configuration.Replace('DATABASE_PASSWORD=', ('DATABASE_PASSWORD=' + (New-LocalSecret)))
    $configuration = $configuration.Replace('FRONTEND_URL=https://lifeos.example.com', 'FRONTEND_URL=http://localhost:8088')
    $configuration = $configuration.Replace('BACKEND_URL=https://lifeos.example.com', 'BACKEND_URL=http://localhost:8088')
    $configuration = $configuration.Replace('SECURE_COOKIE=true', 'SECURE_COOKIE=false').Replace('ACTIVE_PROFILE=production', 'ACTIVE_PROFILE=development')
    [IO.File]::WriteAllText($environmentFile, $configuration, [Text.UTF8Encoding]::new($false))
    Write-Output 'Created an ignored .env for local HTTP with separate random database passwords.'
}
Push-Location $projectDirectory
try {
    & $dockerPath compose up --build -d --wait --wait-timeout 240
    if ($LASTEXITCODE -ne 0) { throw 'LIFEOS startup failed. Inspect docker compose logs before retrying.' }
    Write-Output 'LIFEOS is running at http://localhost:8088. Register your own account to begin.'
    Write-Output 'Stop it with docker compose stop; its database volume is retained.'
} finally { Pop-Location }
