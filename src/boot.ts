import { prepare } from './hire.ts'
// What both sides need is named here, so that it is no part of the two imports below. The
// bundler wraps whatever is imported later, and wrapped code builds a dragon a tenth slower.
import './dragon.ts'
import './groom.ts'
import './lens.ts'
import './thin.ts'

// The one script of the finished page, which its workers run as well, see `hire.ts`.
if (typeof document === 'undefined') void import('./worker.ts')
else {
  prepare()
  void import('./main.ts')
}
