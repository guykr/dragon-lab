// Picks a tier from how long frames take on this very device. It knows nothing about its
// name, and nothing about drawing: the viewer reports times and is told what to do.
//
// Going down is judged by the time between frames. That time never shows room to spare,
// because a screen refreshes at its own pace, so on the way up the viewer first times a few
// frames of the better tier that nobody gets to see.

const sorted = (list: number[]) => [...list].sort((a, b) => a - b)
const share = (list: number[], at: number) => sorted(list)[Math.floor((list.length - 1) * at)]
// A hitch now and then says nothing about detail.
const typical = (list: number[]) => {
  const calm = sorted(list).slice(0, Math.ceil(list.length * 0.9))
  return calm.reduce((sum, x) => sum + x, 0) / calm.length
}
const enough = 40, // frames behind a verdict
  hiccup = 250, // longer than any frame: the page was away or busy
  patience = 9000

export function governor(count: number, start: number) {
  let tier = Math.min(count - 1, Math.max(0, start)),
    refresh = 1000 / 60,
    learned = false,
    raw: number[] = [],
    gaps: number[] = [],
    deaf = 0, // ignores frames until then
    good = 0, // calm for this long
    wait = patience,
    risen = -Infinity,
    // Where a descent began, and how slow it was there.
    fall: { from: number; at: number } | undefined,
    // The time per frame that no tier could change.
    given = 0
  const settle = (now: number, ms = 400) => {
    gaps = []
    deaf = Math.max(deaf, now + ms)
  }
  // The viewer draws at most about sixty times a second, in step with the screen.
  const due = () => refresh * Math.ceil(15.5 / refresh)
  const go = (next: number, now: number) => {
    tier = next
    good = 0
    settle(now)
    return true
  }
  return {
    get tier() {
      return tier
    },
    due,
    // The time between any two callbacks. Before the first dragon stands there they cost
    // nothing, which shows the pace of the screen, such as thirty a second to save power.
    tick(gap: number, idle: boolean) {
      if (gap > hiccup || gap < 3) return
      raw.push(gap)
      if (raw.length < 12) return
      const quick = share(raw, 0.25),
        even = share(raw, 0.7) < quick * 1.12
      raw = []
      if (even && quick < refresh * 0.9) refresh = quick
      else if (even && idle && !learned && quick < 45) refresh = Math.max(refresh, quick)
      learned ||= even && idle
    },
    // Building, drawing small pictures or changing the size slows frames as well.
    ignore: settle,
    // One more frame after another. True when the tier has changed. `cost` tells how long
    // drawing one takes in full.
    drew(gap: number, now: number, cost = () => Infinity): boolean {
      if (gap > hiccup) return settle(now), false
      if (now < deaf) return false
      gaps.push(gap)
      if (gaps.length < enough) return false
      const mean = typical(gaps)
      gaps = []
      if (mean < due() * 1.12) {
        good += mean * enough
        fall = undefined
        given = 0
        return false
      }
      good = 0
      if (mean < due() * 1.3 || (given && mean < given * 1.35)) return false
      given = 0
      // A browser also slows a page that is covered or saves power. Then drawing is quick
      // and giving up detail would gain nothing.
      if (cost() < due() * 0.5) return settle(now, 4000), false
      if (now - risen < 20000) wait = Math.min(600000, wait * 4)
      risen = -Infinity
      fall ??= { from: tier, at: mean }
      if (tier < count - 1) return go(Math.min(count - 1, tier + (mean > due() * 2.4 ? 2 : 1)), now)
      // Everything was given up for nothing, so something else takes the time. Give it back.
      if (fall.from < tier && mean > fall.at * 0.92) {
        given = mean
        const { from } = fall
        fall = undefined
        return go(from, now)
      }
      return false
    },
    // Whether it is time to try the better tier out of sight.
    get curious() {
      return tier > 0 && good > wait
    },
    // What a frame of the better tier took, in full.
    tried(ms: number, now: number): boolean {
      good = 0
      if (ms > due() * 0.6) {
        wait = Math.min(600000, wait * 3)
        return false
      }
      risen = now
      return go(tier - 1, now)
    },
    // The first dragon is timed before it is shown. `time` tells how long a tier takes.
    begin(time: (tier: number) => number, now: number) {
      let ms = time(tier)
      if (ms > due() * 0.75) while (tier < count - 1 && ms > due() * 0.75) ms = time(++tier)
      else while (tier > 0 && ms < due() * 0.45 && time(tier - 1) < due() * 0.6) tier--
      settle(now, 1200)
      return tier
    },
  }
}
export type Governor = ReturnType<typeof governor>
