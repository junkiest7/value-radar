const fs = require('node:fs');
const path = require('node:path');

const src = path.resolve(__dirname, '../../shared/types.ts');
const dest = path.resolve(__dirname, '../src/types/shared.ts');

fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.copyFileSync(src, dest);
console.log('[sync-types] synced shared/types.ts -> mobile/src/types/shared.ts');
