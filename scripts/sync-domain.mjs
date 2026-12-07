// Copies the pure domain layer into the Edge Functions so server and client share one source of truth.
import { cpSync, mkdirSync, rmSync } from 'node:fs';
const target = 'supabase/functions/_shared/domain';
rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
cpSync('src/domain', target, { recursive: true, filter: (p) => !p.endsWith('.test.ts') });
console.log(`domain → ${target}`);
