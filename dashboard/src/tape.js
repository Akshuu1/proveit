// A recorded run as a tape you can play, pause and step through.
// Real AI runs last minutes. The tape is sped up to about half a minute, but holds at the moments worth reading.
const holds = { incident: 1600, diff: 1100, claim: 1700, verdict: 2600, tool: 220 };
const stops = ['alarm', 'incident', 'tool', 'note', 'problem', 'diff', 'claim', 'verdict', 'end'];

export function makeTape(name, recorded) {
  const events = recorded.slice(recorded.findIndex((e) => e.type === 'start')).map((e, at) => ({ ...e, at }));
  const speed = Math.max(1.5, (events.at(-1).t - events[0].t) / 20_000);
  const frames = []; // events that happened at the same moment are shown together
  for (const e of events) {
    let f = frames.at(-1);
    if (f?.t !== e.t) {
      const ms = f ? f.ms + Math.max(f.hold, Math.min(1600, (e.t - f.t) / speed)) : 0;
      frames.push((f = { t: e.t, ms, hold: 0, stop: false, mark: null }));
    }
    f.end = e.at + 1;
    f.hold = Math.max(f.hold, holds[e.type] ?? 0);
    f.stop ||= stops.includes(e.type);
    if (e.type === 'incident') f.mark = 'incident';
    if (e.type === 'verdict') f.mark = e.proven ? 'proven' : 'rejected';
  }
  return { name, events, frames, length: frames.at(-1).ms };
}
