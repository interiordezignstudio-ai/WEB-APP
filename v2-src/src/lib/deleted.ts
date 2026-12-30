/* eslint-disable @typescript-eslint/no-explicit-any */
// Estimates deleted on purpose. The list is part of the studio data, so Google Drive sync shares it with every
// device like any other list. After each merge, sync takes these estimates out, so a device that still has one
// (or has lost its last-synced copy) cannot bring a deleted estimate back. Kept for 90 days.
const KEY = 'deletedEstimates';
const KEEP = 90 * 86400000;
const list = (data: any): any[] => (Array.isArray(data[KEY]) ? data[KEY] : []);

export function markDeleted(data: any, id: string) {
  data[KEY] = [...list(data).filter(e => e && e.id !== id && Date.now() - new Date(e.at).getTime() <= KEEP), { id, at: new Date().toISOString() }];
}
/** Undo / Restore from Trash: the estimate is wanted again. */
export function unmarkDeleted(data: any, id: string) {
  if (list(data).some(e => e && e.id === id)) data[KEY] = list(data).filter(e => e && e.id !== id);
}
/** Take deleted estimates out of `data` (a merged copy from sync). */
export function dropDeleted(data: any) {
  const gone = new Set(list(data).map(e => e && e.id).filter(Boolean));
  if (!gone.size) return;
  if (Array.isArray(data.customEstimates)) data.customEstimates = data.customEstimates.filter((x: any) => !(x && gone.has(x.id)));
  if (data.boqs && typeof data.boqs === 'object') gone.forEach(id => { delete data.boqs[id]; });
}
