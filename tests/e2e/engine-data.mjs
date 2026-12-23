import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

// Learning-engine data integrity checks for the authoritative curriculum
// records that all workload totals are aggregated from.
const root = path.join(import.meta.dirname, '..', '..')
const curriculum = JSON.parse(
  fs.readFileSync(path.join(root, 'src', 'content', 'curriculum.json'), 'utf8'),
)

const trackIds = new Set([
  'fullstack',
  'dsa',
  'generative-ai',
  'system-design',
  'career',
])
const topicIds = new Set()
const topicCodes = new Set()
const subtopicIds = new Set()
let phaseHours = 0
let moduleHours = 0
let topicHours = 0
let topics = 0
let subtopics = 0

for (const phase of curriculum) {
  assert(
    Number.isFinite(phase.hours) && phase.hours > 0,
    `phase ${phase.num} has invalid hours: ${phase.hours}`,
  )
  assert(
    Array.isArray(phase.weeks) && phase.weeks[0] <= phase.weeks[1],
    `phase ${phase.num} has invalid week range`,
  )
  assert(phase.weeks[1] <= 52, `phase ${phase.num} exceeds the 52-week program`)
  phaseHours += phase.hours

  let summedModuleHours = 0
  for (const module of phase.modules) {
    assert(
      Number.isFinite(module.hours) && module.hours > 0,
      `module ${module.id} has invalid hours: ${module.hours}`,
    )
    moduleHours += module.hours
    summedModuleHours += module.hours

    let summedTopicHours = 0
    for (const topic of module.topics) {
      topics++
      assert(
        Number.isFinite(topic.hours) && topic.hours > 0,
        `topic ${topic.code} has invalid hours: ${topic.hours}`,
      )
      // The planner schedules in 30–90 minute blocks derived from topic hours;
      // a curriculum estimate below 30 minutes would be silently inflated.
      assert(
        topic.hours * 60 >= 30,
        `topic ${topic.code} estimate is below the 30-minute planning floor`,
      )
      topicHours += topic.hours
      summedTopicHours += topic.hours

      assert(!topicIds.has(topic.id), `duplicate topic id: ${topic.id}`)
      topicIds.add(topic.id)
      assert(!topicCodes.has(topic.code), `duplicate topic code: ${topic.code}`)
      topicCodes.add(topic.code)
      assert(
        trackIds.has(topic.trackId),
        `topic ${topic.code} has unknown track: ${topic.trackId}`,
      )
      assert(
        Array.isArray(topic.subtopics) && topic.subtopics.length > 0,
        `topic ${topic.code} has no subtopics`,
      )
      subtopics += topic.subtopics.length
      if (topic.subtopicIds) {
        assert.equal(
          topic.subtopicIds.length,
          topic.subtopics.length,
          `topic ${topic.code} subtopicIds length mismatch`,
        )
        for (const id of topic.subtopicIds) {
          assert(!subtopicIds.has(id), `duplicate subtopic id: ${id}`)
          subtopicIds.add(id)
        }
      }
    }
    assert.equal(
      summedTopicHours,
      module.hours,
      `module ${module.id}: topic hours (${summedTopicHours}) do not sum to module hours (${module.hours})`,
    )
  }
  assert.equal(
    summedModuleHours,
    phase.hours,
    `phase ${phase.num}: module hours (${summedModuleHours}) do not sum to phase hours (${phase.hours})`,
  )
}

const totalModuleHours = curriculum.reduce(
  (sum, phase) => sum + phase.modules.reduce((s, m) => s + m.hours, 0),
  0,
)
const totalTopicHours = curriculum.reduce(
  (sum, phase) =>
    sum + phase.modules.reduce((s, m) => s + m.topics.reduce((t, x) => t + x.hours, 0), 0),
  0,
)
assert.equal(phaseHours, moduleHours, 'phase/module hour totals diverge')
assert.equal(phaseHours, totalModuleHours, 'phase/module aggregation diverges')
assert.equal(phaseHours, totalTopicHours, 'phase/topic hour totals diverge')

const coreWeeks = Math.max(
  ...curriculum.filter((p) => !p.extension).map((p) => p.weeks[1]),
)
const allWeeks = Math.max(...curriculum.map((p) => p.weeks[1]))
assert.equal(coreWeeks, 39, 'core program must span 39 weeks')
assert.equal(allWeeks, 52, 'extended program must span 52 weeks')

console.log(
  `engine-data passed: ${curriculum.length} phases, ${topics} topics, ${subtopics} subtopics, ${phaseHours} reconciled hours`,
)
