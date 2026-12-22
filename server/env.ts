import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
try {
 const file=readFileSync(resolve(process.cwd(),'.env'),'utf8');
 for(const line of file.split(/\r?\n/)){const match=line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);if(!match||process.env[match[1]]!==undefined)continue;const value=match[2].replace(/^(["'])(.*)\1$/,'$2');process.env[match[1]]=value;}
} catch { /* Environment variables can be supplied by the host instead. */ }
