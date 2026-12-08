/** One-shot "open this when the screen starts" notes, left by search and shortcut links. */
const hints: Record<string, any> = {};
export function setHint(key: string, value: any = true) { hints[key] = value; }
export function takeHint(key: string) { const v = hints[key]; delete hints[key]; return v; }
/** Takes the hint only when it is for this record. */
export function takeHintFor(key: string, id: string) { if (hints[key] !== id) return false; delete hints[key]; return true; }
