const { spawn } = require('child_process');
const path = require('path');

const serverProc = spawn(process.execPath, [path.join(__dirname, 'server', 'server.js')], {
  stdio: 'inherit',
  cwd: path.join(__dirname, 'server'),
});

const clientProc = spawn(process.execPath, [path.join(__dirname, 'client', 'server.js')], {
  stdio: 'inherit',
  cwd: path.join(__dirname, 'client'),
});

function shutdown() {
  serverProc.kill('SIGTERM');
  clientProc.kill('SIGTERM');
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

serverProc.on('exit', (code) => {
  if (code !== 0) {
    clientProc.kill('SIGTERM');
    process.exit(code || 1);
  }
});
