/* eslint-disable @typescript-eslint/no-explicit-any */
// Built into sync/sync-helper.gs (npm run helper): the helper adds the Meta leads it collects straight into the
// studio data, with the app's own import code (same lead ids, same fields), so no device has to be open.
import { applyMetaRows } from '../src/lib/leadimport';
import { leadsToRows } from '../src/lib/metaads';
export function mergeInbox(state: any, inbox: any[]) {
  if (!inbox.length) return { added: [], changed: false };
  return applyMetaRows(state, null, leadsToRows(inbox), { ownColumns: true });
}
