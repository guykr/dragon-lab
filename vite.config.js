import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
// Workers run the script of the finished page (`src/hire.ts`). From a file on disk only a plain
// worker starts, and there `import.meta` is an error. Only the preloading of parts asks for it,
// and a page that is one file has none.
const plain = {
  name: 'plain-script',
  generateBundle(_, bundle) {
    for (const part of Object.values(bundle)) if (part.type === 'chunk') part.code = part.code.replaceAll('import.meta', '({})')
  },
}
export default defineConfig({
  base: './',
  plugins: [plain, viteSingleFile()],
  // The preloading would also look for a document, which a worker does not have.
  build: { modulePreload: false },
  server: { host: '127.0.0.1', port: 5188, strictPort: true },
})
