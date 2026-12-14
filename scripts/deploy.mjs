import { spawn } from 'node:child_process';

function runNpm(args) {
  return new Promise((resolve, reject) => {
    const windows = process.platform === 'win32';
    const command = windows ? process.env.ComSpec || 'cmd.exe' : 'npm';
    const commandArgs = windows ? ['/d', '/s', '/c', 'npm', ...args] : args;
    const child = spawn(command, commandArgs, { stdio: 'inherit' });
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      if (signal) reject(new Error(`npm 被信号 ${signal} 终止。`));
      else if (code !== 0) reject(new Error(`npm 退出码为 ${code}。`));
      else resolve();
    });
  });
}

await runNpm(['ci']);
await runNpm(['run', 'build']);
console.log('部署准备完成。运行 npm start 启动本地服务。');
