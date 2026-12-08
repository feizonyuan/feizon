import { defineConfig } from 'vite';
import { readFileSync } from 'fs';
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
export default defineConfig({ base: './', define: { __VERSION__: JSON.stringify(version) }, build: { target: 'es2022', chunkSizeWarningLimit: 2000 } });
