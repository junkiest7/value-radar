import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const src = resolve(__dirname, '../../shared/types.ts');
const dest = resolve(__dirname, '../src/types/shared.ts');

mkdirSync(dirname(dest), { recursive: true });
copyFileSync(src, dest);
console.log('[sync-types] synced shared/types.ts -> server/src/types/shared.ts');
