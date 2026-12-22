import { defineConfig } from 'vite';
import pyodideAssets from 'crypto-lab-hidden-bit/vite-pyodide';
import pythonKit from 'crypto-lab-hidden-bit/vite-python-kit';

export default defineConfig({
  worker: { format: 'es' as const },
  plugins: [
    pyodideAssets(),
    pythonKit({ directory: 'python', fileName: 'isogeny-gate-python-kit.zip', prefix: 'isogeny-gate-python-kit' }),
  ],
  base: '/crypto-lab-isogeny-gate/',
  build: {
    target: 'es2022',
    outDir: 'dist',
  },
});
