import { spawn } from 'node:child_process';

const processes = [
  { name: 'api', color: '\x1b[36m', cmd: 'npm', args: ['--prefix', 'backend', 'run', 'dev'] },
  { name: 'web', color: '\x1b[33m', cmd: 'npm', args: ['--prefix', 'frontend', 'run', 'dev'] },
];

const reset = '\x1b[0m';
const children = [];
let shuttingDown = false;

function prefixStream(stream, tag, color, target) {
  let buffer = '';
  stream.on('data', (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      target.write(`${color}[${tag}]${reset} ${line}\n`);
    }
  });
  stream.on('end', () => {
    if (buffer.length > 0) {
      target.write(`${color}[${tag}]${reset} ${buffer}\n`);
    }
  });
}

function stopAll(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed && child.exitCode === null) {
      child.kill('SIGTERM');
    }
  }
  const timer = setTimeout(() => {
    for (const child of children) {
      if (child.exitCode === null) {
        child.kill('SIGKILL');
      }
    }
    process.exit(exitCode);
  }, 4000);
  timer.unref();
}

console.log('Starting Aurelia Grand Hotel locally (API :4000, Web :5173, Docs :4000/api/docs)...');

for (const spec of processes) {
  const child = spawn(spec.cmd, spec.args, {
    stdio: ['ignore', 'pipe', 'pipe'],
    env: process.env,
    shell: process.platform === 'win32',
  });
  children.push(child);
  prefixStream(child.stdout, spec.name, spec.color, process.stdout);
  prefixStream(child.stderr, spec.name, spec.color, process.stderr);

  child.on('exit', (code, signal) => {
    if (!shuttingDown) {
      console.error(`[${spec.name}] exited (code=${code ?? 'null'}, signal=${signal ?? 'none'}). Stopping sibling process...`);
      stopAll(code ?? 1);
    }
  });
}

process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));
