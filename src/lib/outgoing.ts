// What the arrow by the message box sends: whatever is picked on the card under
// the last reply, then what's typed, with its photos. Kept free of React so node can test it.
import { answersMessage, pickedAnswers, type Ask, type AskAnswer } from './asks.ts';
import { followUpMessage } from './done-card.ts';
import { withPictureMarkers } from './uploads.ts';

export type Outgoing = { text: string; answers?: AskAnswer[] };

export function outgoing({
  draft,
  photos,
  asks = [],
  picks = {},
  next = [],
  ticked = [],
}: {
  draft: string;
  // How many photos go along.
  photos: number;
  // The question card, when it's showing: ask index to option index.
  asks?: Ask[];
  picks?: Record<number, number>;
  // The Done card's follow-ups, when it's showing, and the ticked ones.
  next?: string[];
  ticked?: number[];
}): Outgoing {
  const typed = withPictureMarkers(draft, photos);
  const answers = pickedAnswers(asks, picks).map((p) => p.answer);
  if (answers.length) return { text: answersMessage(asks, picks, typed), answers };
  return { text: [followUpMessage(next, ticked), typed].filter(Boolean).join('\n\n') };
}
