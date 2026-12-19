import type { LearningResource } from './TopicLearningHub'

/**
 * Built-in demo video library — structured seed data, kept separate from
 * user-created resources (ids are prefixed `demo-`, never persisted to app
 * state, never deletable from the UI). Intended to move to a backend-managed
 * library later; no backend in this release.
 *
 * All three entries target the "How the Web Works" module (Foundations),
 * topic 1.1.1 Internet Fundamentals. URLs, titles and channels were verified
 * against actual YouTube metadata before committing:
 *  - hJHvdBlSxug — "How The Web Works - The Big Picture" · Academind
 *  - qz0aGYrrlhU — "HTML Tutorial for Beginners: HTML Crash Course" ·
 *    Programming with Mosh (chapter "How the Web Works" at 09:36)
 *  - zN8YNNHcaZc — "How does the internet work? (Full Course)" · freeCodeCamp.org
 */
const HOW_WEB_WORKS_TOPIC = 'topic-b4489546-7225-4c9f-8477-bb768a775538'

const DEMO_CREATED_AT = Date.UTC(2026, 0, 1)

export type DemoResource = LearningResource & { channel: string }

export const DEMO_RESOURCES: DemoResource[] = [
  {
    id: 'demo-video-web-big-picture',
    topicId: HOW_WEB_WORKS_TOPIC,
    title: 'How The Web Works - The Big Picture',
    kind: 'youtube',
    url: 'https://www.youtube.com/watch?v=hJHvdBlSxug',
    channel: 'Academind',
    createdAt: DEMO_CREATED_AT,
  },
  {
    id: 'demo-video-html-crash-course',
    topicId: HOW_WEB_WORKS_TOPIC,
    title: 'HTML Tutorial for Beginners: HTML Crash Course',
    kind: 'youtube',
    url: 'https://www.youtube.com/watch?v=qz0aGYrrlhU',
    channel: 'Programming with Mosh',
    createdAt: DEMO_CREATED_AT,
  },
  {
    id: 'demo-video-internet-full-course',
    topicId: HOW_WEB_WORKS_TOPIC,
    title: 'How does the internet work? (Full Course)',
    kind: 'youtube',
    url: 'https://www.youtube.com/watch?v=zN8YNNHcaZc',
    channel: 'freeCodeCamp.org',
    createdAt: DEMO_CREATED_AT,
  },
]

export const isDemoResource = (id: string) => id.startsWith('demo-')
