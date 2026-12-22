$ErrorActionPreference = 'Stop'

$baseDir = Join-Path $env:ProgramFiles 'MySQL\MySQL Server 8.0'
$serverPath = Join-Path $baseDir 'bin\mysqld.exe'
$stateDir = Join-Path $env:LOCALAPPDATA 'SqlBattle2026'
$dataDir = Join-Path $stateDir 'mysql-data'
$port = 3308

if (-not (Test-Path $serverPath)) {
  throw "MySQL 8 server was not found at $serverPath."
}
if (-not (Test-Path (Join-Path $dataDir 'mysql'))) {
  throw "The local MySQL data directory is not initialized: $dataDir"
}

$listener = Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue
if ($listener) {
  Write-Output "MySQL is already listening on 127.0.0.1:$port."
  exit 0
}

$logPath = Join-Path $stateDir 'mysql-server.err'
$pidPath = Join-Path $stateDir 'mysql-server.pid'
$arguments = @(
  "--basedir=`"$baseDir`"",
  "--datadir=`"$dataDir`"",
  "--port=$port",
  '--bind-address=127.0.0.1',
  '--mysqlx=0',
  "--log-error=`"$logPath`"",
  "--pid-file=`"$pidPath`""
)

$process = Start-Process -FilePath $serverPath -ArgumentList $arguments -WindowStyle Hidden -PassThru
for ($attempt = 0; $attempt -lt 30; $attempt++) {
  Start-Sleep -Seconds 1
  $listener = Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue
  if ($listener) {
    Write-Output "Started local MySQL (PID $($process.Id)) on 127.0.0.1:$port."
    exit 0
  }
  $process.Refresh()
  if ($process.HasExited) {
    throw "MySQL exited during startup. Check $logPath."
  }
}

throw "MySQL did not listen on port $port within 30 seconds. Check $logPath."
