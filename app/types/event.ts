/**
 * App-facing shape of an event.
 *
 * The contract lives in `shared/event-schema.ts` and is shared with
 * `content.config.ts`, so the type cannot drift from the schema again. A
 * `queryCollection('events')` row is this shape plus the keys @nuxt/content
 * adds (`path`, `title`, `body`, …).
 *
 * `EventFrontmatterInput` is used rather than the parsed output because
 * @nuxt/content stores the frontmatter as written: a defaulted field such as
 * `isFree` is simply absent when the author omitted it, so components must
 * treat it as possibly undefined.
 */
import type { EventFrontmatterInput } from '../../shared/event-schema'

export type {
  EventCategory,
  EventFormat,
  EventFrontmatter,
  EventFrontmatterInput,
  EventLink,
  EventPrice,
  EventStatus,
  EventTickets,
  EventC4P,
  EventImage,
  EventSubmitter,
  EventSource,
} from '../../shared/event-schema'

export type TechEvent = EventFrontmatterInput & {
  path: string
}

export type EventPage = TechEvent
