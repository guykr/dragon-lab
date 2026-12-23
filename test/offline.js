// Exercise this checkout's single-file build even if another worktree owns the dev port.
import { pathToFileURL } from 'node:url'

process.env.LAB_URL = pathToFileURL('dist/index.html').href
for (const suite of ['browse', 'combine', 'evolution', 'maturity', 'growth-gallery', 'fidelity', 'life', 'collection', 'hatch', 'bloodline', 'photo', 'card', 'controls', 'walk']) {
  console.log('Running offline', suite)
  await import('./' + suite + '.js')
}
