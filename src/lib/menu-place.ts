// Where a menu goes for the button that opened it. Kept free of React so node can test it.

export type Rect = { x: number; y: number; width: number; height: number };
export type Placed = { left: number; top: number; maxHeight: number; origin: string };

export const MENU_WIDTH = 264;
// The closest a menu gets to the screen's edges.
const EDGE = 12;
const GAP = 8;

// Over a button, the menu covers it, as on iOS 26: it lines up with the button's
// near edge and opens away from the screen's edge. Beside it (a hold on a bot),
// it leaves what you held in view.
export function placeMenu(
  anchor: Rect,
  height: number,
  screen: { width: number; height: number; top: number; bottom: number },
  beside = false,
): Placed {
  const middle = anchor.x + anchor.width / 2;
  // Which side of the screen the button is on. The middle third gets a centered menu.
  const side = middle < screen.width / 3 ? 'left' : middle > (screen.width * 2) / 3 ? 'right' : 'center';
  const wanted = side === 'left' ? anchor.x : side === 'right' ? anchor.x + anchor.width - MENU_WIDTH : middle - MENU_WIDTH / 2;
  const left = Math.max(EDGE, Math.min(wanted, screen.width - EDGE - MENU_WIDTH));

  const first = screen.top + EDGE;
  const last = screen.height - screen.bottom - EDGE;
  const maxHeight = last - first;
  const tall = Math.min(height, maxHeight);
  const downFrom = beside ? anchor.y + anchor.height + GAP : anchor.y;
  const upFrom = beside ? anchor.y - GAP : anchor.y + anchor.height;
  const roomDown = last - downFrom;
  const roomUp = upFrom - first;
  const down = tall <= roomDown || roomDown >= roomUp;
  // With no room either way, it slides until it fits.
  const top = Math.max(first, Math.min(down ? downFrom : upFrom - tall, last - tall));
  return { left, top, maxHeight, origin: `${down ? 'top' : 'bottom'} ${side}` };
}
