// settings.time. All dimensions and gesture distances use the native 160 × 128 grid.
export const isClockWheel = page => page === 'timeWheel' || page === 'dateWheel'
export const wheelY = 64, wheelPitch = 31, bandRadius = 17

export function clockFields(s, page) {
  const d = new Date(s.now + s.offsetMs)
  const month = d.getMonth() + 1
  return page === 'timeWheel'
    ? { values:[d.getHours(), d.getMinutes()], counts:[24, 60], first:0 }
    : { values:[month, d.getDate()], counts:[12, monthDays(d.getFullYear(), month)], first:1 }
}

const monthDays = (year, month) => new Date(year, month, 0).getDate()
export function wheelNumber({values, counts, first}, column, steps) {
  const count = counts[column]
  return first + ((values[column] - first + steps % count + count) % count)
}

// Edit one local field without carrying into a neighbouring column. Keep the
// simulator's time source intact: faces, overlays and timers all use offsetMs.
export function stepClock(s, input) {
  const page = s.stack.at(-1)?.page
  const column = input?.column, steps = input?.steps
  if (!isClockWheel(page) || (column !== 0 && column !== 1) || !Number.isSafeInteger(steps) || !steps) return
  const fields = clockFields(s, page)
  const value = wheelNumber(fields, column, steps)
  if (value === fields.values[column]) return
  const d = new Date(s.now + s.offsetMs)
  if (page === 'timeWheel') {
    fields.values[column] = value
    d.setHours(...fields.values, 0, 0)
  } else if (column === 0) {
    // Pass the day in the same call so Jan 31 → February never rolls into March.
    d.setMonth(value - 1, Math.min(d.getDate(), monthDays(d.getFullYear(), value)))
  } else {
    d.setDate(value)
  }
  s.offsetMs = d.getTime() - s.now
  s.lastTouch = s.now
}

// A short stroke advances one step. A fast, deliberate fling can add two.
export function wheelSteps(dy, speed) {
  if (Math.abs(dy) < 11) return 0
  const travel = Math.abs(dy) / wheelPitch
  const coast = travel > 1.35 && dy * speed > 0
    ? Math.min(2, Math.max(0, Math.abs(speed) - .52) * 2) : 0
  return -Math.sign(dy) * Math.max(1, Math.round(travel + coast))
}
