// Exercise this checkout's single-file build even if another worktree owns the dev port.
// Every suite runs on the server, so here two of them prove that the file stands alone.
import { pathToFileURL } from 'node:url'

process.env.LAB_URL = pathToFileURL('dist/index.html').href
for (const suite of ['browse', 'card']) {
  console.log('Running offline', suite)
  await import('./' + suite + '.js')
}
