const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

if (process.platform !== 'win32') {
  console.error('O monitor do 442 precisa ser compilado no Windows.');
  process.exit(1);
}

const nativeDir = path.join(__dirname, '..', 'native');
const compiler = path.join(process.env.SystemRoot || 'C:\\Windows', 'Microsoft.NET',
  'Framework64', 'v4.0.30319', 'csc.exe');
if (!fs.existsSync(compiler)) {
  console.error('Compilador do .NET Framework não encontrado em ' + compiler);
  process.exit(1);
}

const result = spawnSync(compiler, [
  '/nologo', '/target:exe', '/platform:x64', '/optimize+',
  '/out:442-monitor.exe', 'Monitor.cs'
], { cwd: nativeDir, stdio: 'inherit' });

if (result.error) console.error(result.error.message);
process.exitCode = result.status ?? 1;
