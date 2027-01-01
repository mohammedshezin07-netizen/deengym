export type BackPriority = 4 | 3 | 2;
// 4 = Modal / Bottom Sheet / Search Overlay / Drawer
// 3 = Full-Screen Immersion Mode
// 2 = Reader / Detail screen (Surah, Book, Prophet, Namaz Guide)

interface StackEntry {
  id: number;
  priority: BackPriority;
  handler: () => void;
}

let nextId = 1;
const stack: StackEntry[] = [];

export function registerBackHandler(priority: BackPriority, handler: () => void): () => void {
  const id = nextId++;
  stack.push({ id, priority, handler });
  return () => {
    const idx = stack.findIndex((e) => e.id === id);
    if (idx !== -1) stack.splice(idx, 1);
  };
}

/**
 * Runs the highest-priority registered back handler (most recently added wins ties).
 * Returns true if consumed, false if caller should fall back to tab/exit navigation.
 */
export function dispatchBackButton(): boolean {
  if (stack.length === 0) return false;
  let bestIdx = -1;
  let bestPriority = -1;
  for (let i = stack.length - 1; i >= 0; i -= 1) {
    if (stack[i].priority > bestPriority) {
      bestPriority = stack[i].priority;
      bestIdx = i;
    }
  }
  if (bestIdx === -1) return false;
  const entry = stack[bestIdx];
  entry.handler();
  return true;
}
