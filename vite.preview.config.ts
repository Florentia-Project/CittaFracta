import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// One self-contained file that opens with a double-click.
export default defineConfig({ base: './', publicDir: false, plugins: [react(), viteSingleFile()], build: { outDir: 'preview-dist', assetsInlineLimit: 1e8 } });
