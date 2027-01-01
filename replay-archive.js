'use strict'

function section(page,id) {
  const start = '<script id="' + id + '" type="application/json">'
  const offset = page.indexOf(start)
  if (offset < 0) throw Error('Missing archive section: ' + id)
  return JSON.parse(page.slice(offset + start.length, page.indexOf('</script>', offset)))
}
function readArchive(page) {
  return {records:section(page,'data'), media:section(page,'media')}
}

function projectClips(card, media) {
  return (card.events || []).map((e, index) => ({
    id: e.id || ('clip-' + (index + 1)),
    kind: e.kind || 'meeting',
    turn: e.turn || 1,
    duration_ms: e.duration_ms || null,
    summary: e.summary || null,
    script: e.script || null,
    translation: e.translation || null,
    segments: e.transcript?.segments || [],
    audio: media[e.sha] ? 'data:audio/mpeg;base64,' + media[e.sha] : null
  }))
}

function projectSeats(seats) {
  return (seats || []).map(seat => ({
    family: seat.family,
    model: seat.model,
    status: seat.status,
    issue: seat.issue || null,
    originals: (seat.originals || []).map(o => ({
      tag: o.tag,
      status: o.status,
      anchor: o.anchor || null,
      votes: o.votes || [],
      raw: o.raw || null
    }))
  }))
}

function projectSlot({records, media}, q, arm, model, includeClips = true) {
  if (!records.questions[q]?.includes(arm) || !Object.hasOwn(records.agents, model)) return null
  const slot = records.slots[model + '/' + arm]
  if (!slot) return null
  const card = records.cards[arm]
  const evidence = slot.evidence || {}
  return {
    question: q,
    arm,
    model,
    version: card.version,
    revision: slot.revision,
    whole: records.whole[model + '/' + q],
    caseVerdict: slot.verdict,
    goal: card.goal || null,
    summary: card.summary || null,
    primary: card.primary || null,
    abilities: card.abilities || [],
    oral: Boolean(card.oral),
    public: card.public || null,
    checks: card.checks || [],
    scored: slot.score?.checks || {},
    seats: projectSeats(slot.score?.seats),
    clips: includeClips ? projectClips(card, media) : undefined,
    inputs: (evidence.inputs || []).map(i => ({
      id: i.id || null,
      kind: i.kind || null,
      turn: i.turn || 1,
      start: i.start,
      end: i.end,
      duration_ms: i.duration_ms || null,
      voiced: i.voiced ?? null,
      tail: i.tail ?? null
    })),
    config: evidence.config || [],
    marks: evidence.marks || [],
    playback: evidence.playback || null,
    native: evidence.native || null,
    replies: (evidence.replies || []).map(r => ({
      turn: r.turn || 1,
      start: r.start,
      end: r.end,
      early: Boolean(r.early),
      text: r.transcript?.text || null,
      audio: media[r.sha] ? 'data:audio/mpeg;base64,' + media[r.sha] : null
    })),
    texts: evidence.text || [],
    tools: evidence.tools || [],
    terminal: evidence.terminal || null
  }
}

function projectReplay(snapshot, q, arm, model, options = {}) {
  return projectSlot(snapshot, q, arm, model, options.includeClips !== false)
}

function projectCase(snapshot, q, arm) {
  const {records, media} = snapshot
  if (!records.questions[q]?.includes(arm)) return null
  const card = records.cards[arm]
  if (!card) return null
  const models = {}
  for (const key of Object.keys(records.agents)) {
    const slot = projectSlot(snapshot, q, arm, key, false)
    if (slot) models[key] = slot
  }
  return {
    question: q,
    arm,
    version: card.version,
    label: card.label || null,
    goal: card.goal || null,
    summary: card.summary || null,
    primary: card.primary || null,
    abilities: card.abilities || [],
    oral: Boolean(card.oral),
    public: card.public || null,
    clips: projectClips(card, media),
    checks: card.checks || [],
    models
  }
}

if(typeof module==='object' && module.exports)module.exports={readArchive,projectReplay,projectCase}
