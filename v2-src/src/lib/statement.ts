/* eslint-disable @typescript-eslint/no-explicit-any */
// Payment statements (PDF) for the ledger, a vendor or a client — port of the studio app's paymentStatementSpec + its three buttons.
import { formatINR } from './home';
import { fmtDay } from './site';
import { clientFinance } from './clients';
import { moneyList, moneySum, moneyTitle, partyName, vendorById } from './payments';
import { clientReceived, payDirIsIn, payDirMatch, payMatchesVendorCat, paySearchText } from './paymain';
import type { Spec } from './docspec';

const today = () => new Date().toISOString().split('T')[0];
const clientById = (state: any, id: string) => (state.clients || []).find((c: any) => c.id === id);

export function periodText(rows: any[], rngLabel: string) {
  if (!rows.length) return rngLabel;
  const ds = rows.map(m => m.date).filter(Boolean).sort();
  return ds.length ? `${fmtDay(ds[0])} – ${fmtDay(ds[ds.length - 1])}` : rngLabel;
}

/** rows: payments to show; who: { vendor } | { client } | {} (+ project, filterNote). */
export function paymentStatementSpec(state: any, rows: any[], who: any, periodLabel: string): Spec {
  const list = rows.slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const ins = list.filter(m => m.dir === 'in'), outs = list.filter(m => m.dir === 'out');
  const v = who.vendor, c = who.client;
  const studio = (state.studioProfile || {}).name || 'Studio';
  const onlyOut = !ins.length && outs.length, onlyIn = ins.length && !outs.length;
  const title = v ? 'PAYMENT STATEMENT' : c && onlyIn ? 'PAYMENT RECEIPT STATEMENT' : c ? 'PROJECT PAYMENT STATEMENT' : 'PAYMENT STATEMENT';
  const cells = (m: any) => {
    const proj = (clientById(state, m.clientId) || {}).name || (m.dir === 'out' ? 'Office / general' : '');
    const main = m.dir === 'in' ? (moneyTitle(state, m) || 'Payment received') : (m.work || moneyTitle(state, m) || 'Payment');
    const sub = [!c && !who.project && proj ? proj : '', !v && m.dir === 'out' ? partyName(state, m) : '', !c && m.dir === 'in' ? partyName(state, m) : '', m.note && !m.auto ? m.note : ''].filter(Boolean).join(' · ');
    return [fmtDay(m.date), { main, sub }, [m.mode, m.ref ? 'Ref ' + m.ref : ''].filter(Boolean).join('\n') || '—', `${onlyIn || onlyOut ? '' : m.dir === 'in' ? '+ ' : '− '}${formatINR(m.amount)}`];
  };
  const cols: any[] = [{ label: 'Date', w: 26 }, { label: v ? 'Paid for' : c ? 'Payment for' : 'Details', w: 92 }, { label: 'Mode / reference', w: 36, muted: true }, { label: 'Amount', w: 32, align: 'right' }];
  const blocks: any[] = [{ type: 'table', cols, rows: list.map(m => ({ cells: cells(m) })) }];
  const tot: any[] = [];
  if (ins.length) tot.push([onlyIn ? 'Total received' : 'Total received (in)', formatINR(moneySum(ins)), { bold: true, fill: onlyIn ? '#F8E9DF' : undefined, color: onlyIn ? '#A44A22' : undefined }]);
  if (outs.length) tot.push([onlyOut ? 'Total paid' : 'Total paid (out)', formatINR(moneySum(outs)), { bold: true, fill: onlyOut ? '#F8E9DF' : undefined, color: onlyOut ? '#A44A22' : undefined }]);
  if (ins.length && outs.length) { const net = moneySum(ins) - moneySum(outs); tot.push(['Net (received − paid)', `${net < 0 ? '− ' : ''}${formatINR(Math.abs(net))}`, { bold: true, fill: '#F8E9DF', color: '#A44A22' }]); }
  if (c && onlyIn) {
    const f = clientFinance(state, c); const all = clientReceived(state, c.id);
    if (f.contract) {
      tot.push(['Contract value', formatINR(f.contract), {}]);
      if (all !== moneySum(ins)) tot.push(['Received in total (all dates)', formatINR(all), {}]);
      tot.push(['Balance due', formatINR(Math.max(0, f.contract - all)), { bold: true }]);
    }
  }
  blocks.push({ type: 'totals', rows: tot });
  blocks.push({ type: 'text', text: v ? `Payments made by ${studio} to ${v.name}${who.project ? ' for ' + who.project.name : ''} (${periodLabel}). Please check and confirm.` : c && onlyIn ? `Payments received by ${studio} from ${c.name} (${periodLabel}). Thank you.` : c ? `Money received and paid for ${c.name} (${periodLabel}).` : `Payments (${periodLabel}).` });
  const party = v || c;
  return {
    title, docTitle: `${title.charAt(0) + title.slice(1).toLowerCase()} — ${party ? party.name : 'Payments'}`,
    filename: `Statement_${String(party ? party.name : 'Payments').replace(/[^\w]+/g, '_')}.html`,
    info: {
      leftLabel: v ? 'Paid to' : c ? (onlyIn ? 'Received from' : 'Project') : 'Statement',
      leftName: party ? party.name : 'All payments',
      leftSub: v ? [v.trade, v.phone].filter(Boolean).join(' · ') : c ? [c.address, c.phone].filter(Boolean).join(' · ') : '',
      rightLabel: 'Statement',
      rightLines: [periodLabel, who.project ? `Project: ${who.project.name}` : `${list.length} payment${list.length === 1 ? '' : 's'}`, who.filterNote || `Date: ${fmtDay(today())}`].filter(Boolean),
    },
    blocks,
    signatures: v ? [`For ${studio}`, `${v.name} — received`] : c && onlyIn ? ['Client acknowledgement', `For ${studio}`] : [`For ${studio}`, 'Checked by'],
  };
}

/** Payments screen → "Statement PDF" for the rows shown. */
export function ledgerStatement(state: any, rows: any[], rng: { label: string }): Spec | null {
  if (!rows.length) return null;
  const vendorIds = [...new Set(rows.map(m => m.vendorId).filter(Boolean))];
  const clientIds = [...new Set(rows.map(m => m.clientId).filter(Boolean))];
  const allOut = rows.every(m => m.dir === 'out'), allIn = rows.every(m => m.dir === 'in');
  const who = allOut && vendorIds.length === 1 && rows.every(m => m.vendorId === vendorIds[0]) ? { vendor: vendorById(state, vendorIds[0]) }
    : allIn && clientIds.length === 1 && rows.every(m => m.clientId === clientIds[0]) ? { client: clientById(state, clientIds[0]) } : {};
  return paymentStatementSpec(state, rows, who, rng.label === 'All time' ? periodText(rows, rng.label) : rng.label);
}
/** Vendors → "Statement PDF" for one vendor in the chosen period. Returns null when there is nothing to show. */
export function vendorStatement(state: any, v: any, rng: { from: string; to: string; label: string }): Spec | null {
  const rows = moneyList(state, { dir: 'out' }).filter((m: any) => m.vendorId === v.id && (!rng.from || m.date >= rng.from) && (!rng.to || m.date <= rng.to));
  if (!rows.length) return null;
  return paymentStatementSpec(state, rows, { vendor: v }, rng.label === 'All time' ? periodText(rows, rng.label) : rng.label);
}

export type HubPayF = { dir: string; v: string; cat: string; q: string };
export const HUB_DIR_NAMES: Record<string, string> = { in: 'Received only', out: 'Paid out only', fees: 'Design & PM fees', 'fee:design': 'Design fee', 'fee:pm': 'Project management fee', nofees: 'Without fees' };
/** A client's money in & out with the per-project filters (exactly what the lists show). */
export function hubPayRows(state: any, c: any, hf: HubPayF, canEditBilling: boolean) {
  const allIns = moneyList(state, { dir: 'in', clientId: c.id }), allOuts = moneyList(state, { dir: 'out', clientId: c.id });
  const hq = (hf.q || '').toLowerCase();
  const ins = hf.v || hf.cat || hf.dir === 'out' ? [] : allIns.filter((m: any) => payDirMatch(state, m, hf.dir || '') && (!hq || paySearchText(state, m).includes(hq)));
  const outs = payDirIsIn(hf.dir) ? [] : allOuts.filter((m: any) => payMatchesVendorCat(state, m, hf.v || '', hf.cat || '') && (!hq || paySearchText(state, m).includes(hq)));
  return { allIns, allOuts, ins, outs, pdfOuts: payDirIsIn(hf.dir) || !canEditBilling ? [] : outs };
}
/** Client → Payments → "PDF (as filtered)". */
export function clientStatement(state: any, c: any, hf: HubPayF, canEditBilling: boolean): Spec | null {
  const { ins, pdfOuts: outs } = hubPayRows(state, c, hf, canEditBilling);
  const rows = ins.concat(outs);
  if (!rows.length) return null;
  const vIds = [...new Set(outs.map((m: any) => m.vendorId).filter(Boolean))] as string[];
  const note = [hf.dir && HUB_DIR_NAMES[hf.dir], hf.cat ? hf.cat.replace(/^\w+:/, '') : '', hf.q ? `“${hf.q}”` : ''].filter(Boolean).join(' · ');
  const who: any = !ins.length && vIds.length === 1 && outs.every((m: any) => m.vendorId === vIds[0]) ? { vendor: vendorById(state, vIds[0]), project: c } : { client: c };
  if (note) who.filterNote = `Filter: ${note}`;
  return paymentStatementSpec(state, rows, who, periodText(rows, 'All payments'));
}
