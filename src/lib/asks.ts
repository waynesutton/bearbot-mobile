// The questions an agent leaves under its reply, and the message that answers
// them. Kept free of React so node can test it. The message is built the way
// Threadbear's own iPhone app builds it, so the Mac shows the picks as answers.

// One question or step from the agent's card (the `asks` on a thread row).
export type Ask = {
  action: string;
  why?: string;
  options?: string[];
  // What each option does, one per option.
  optionNotes?: string[];
  // The agent's own pick, an index into options.
  suggested?: number;
  links?: { title: string; url: string }[];
  ticked?: boolean;
};

export type AskAnswer = { action: string; answer: string };

// The picked asks as answers, in the card's order. Picks are ask index to option index.
export function pickedAnswers(asks: Ask[], picks: Record<number, number>): { index: number; answer: AskAnswer }[] {
  const out: { index: number; answer: AskAnswer }[] = [];
  asks.forEach((ask, index) => {
    const answer = ask.options?.[picks[index]];
    if (answer !== undefined) out.push({ index, answer: { action: ask.action, answer } });
  });
  return out;
}

// Each question then its answer, numbered by its place on the card when there
// are several, then anything else you wrote.
export function answersMessage(asks: Ask[], picks: Record<number, number>, extra = ''): string {
  const parts = pickedAnswers(asks, picks).map(({ index, answer }) =>
    asks.length === 1 ? `${answer.action}\n${answer.answer}` : `${index + 1}. ${answer.action}\n   ${answer.answer.replace(/\n/g, '\n   ')}`,
  );
  const more = extra.trim();
  if (more) parts.push(more);
  return parts.join('\n\n');
}

// Only web links open from a phone. Thread and review links belong to the Mac app.
export function webLinks(ask: Ask): { title: string; url: string }[] {
  return (ask.links ?? []).filter((l) => /^https?:\/\//i.test(l.url));
}
