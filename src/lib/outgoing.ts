// What the arrow by the message box sends: whatever is picked on the card under
// the last reply, then what's typed, with its attachments. Kept free of React so node can test it.
import { answersMessage, pickedAnswers, type Ask, type AskAnswer } from './asks.ts';
import { followUpMessage } from './done-card.ts';
import { withMediaMarkers } from './uploads.ts';

export type Outgoing = { text: string; answers?: AskAnswer[] };

export function outgoing({
  draft,
  photos,
  videos = 0,
  documents = 0,
  asks = [],
  picks = {},
  next = [],
  ticked = [],
}: {
  draft: string;
  // How many attachments go along.
  photos: number;
  videos?: number;
  documents?: number;
  // The question card, when it's showing: ask index to option index.
  asks?: Ask[];
  picks?: Record<number, number>;
  // The Done card's follow-ups, when it's showing, and the ticked ones.
  next?: string[];
  ticked?: number[];
}): Outgoing {
  const typed = withMediaMarkers(draft, photos, videos, documents);
  const answers = pickedAnswers(asks, picks).map((p) => p.answer);
  if (answers.length) return { text: answersMessage(asks, picks, typed), answers };
  return { text: [followUpMessage(next, ticked), typed].filter(Boolean).join('\n\n') };
}
