import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],

  resolve: {
    alias: {
      // Allows imports like: import Foo from '@/components/Foo'
      // instead of:          import Foo from '../../components/Foo'
      '@': path.resolve(__dirname, './src'),
    },
  },

  // PDF.js uses web workers. This tells Vite to treat the worker
  // files correctly so they load in the browser without errors.
  optimizeDeps: {
    exclude: ['pdfjs-dist'],
  },

  // Copy the PDF.js worker file to the build output
  // so the PDF viewer can load it at runtime.
  assetsInclude: ['**/*.worker.js'],
})
