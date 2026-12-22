import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const dir = new URL('./prompts/', import.meta.url);
const load = (name:string) => readFileSync(fileURLToPath(new URL(name,dir)),'utf8');
export const promptFiles:Record<string,string>={purchasing:load('purchasing.md'),sales:load('sales.md'),finance_approvals:load('finance_approvals.md'),hr_onboarding:load('hr_onboarding.md'),logistics:load('logistics.md'),software_release_architecture:load('software_release_architecture.md')};
