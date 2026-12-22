import { spawn } from 'node:child_process';
const jobs=[
  spawn(process.execPath,['node_modules/tsx/dist/cli.mjs','server/index.ts'],{stdio:'inherit'}),
  spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','0.0.0.0'],{stdio:'inherit'}),
];
for(const job of jobs)job.on('exit',code=>{if(code!==null&&code!==0){for(const child of jobs)child.kill();process.exitCode=code;}});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{for(const job of jobs)job.kill(signal);});
