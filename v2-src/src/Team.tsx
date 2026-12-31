/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import { Icon } from './icons';
import Dialog from './ui/Dialog';
import { ACCESS_SCREENS, getRoles, hasPw, idleMinutes, isTeamManager, normPerm, staffPerms } from './lib/access';
import { toast } from './lib/save';
import { ACCESS_ABILITIES, IDLE_OPTIONS, TEAM_AREAS, deleteRole, rolePerm, saveRole, addMember, areaLevel, editMember, initials, presets, removeMember, removePassword, setArea, setFlag, setIdle, setPassword, setPreset, setScope, staffUser, teamLabel } from './lib/team';

export default function Team({ state, staff }: { state: any; staff: any }) {
  const canManage = Boolean(staffPerms(state, staff).canManageTeam);
  const team: any[] = state.staff || [];
  const [selId, setSelId] = useState<string>(() => staff.id);
  const sel = team.find(x => x.id === selId) || team.find(x => x.id === staff.id) || team[0];
  const [add, setAdd] = useState({ name: '', email: '', role: 'Interior Designer' });
  const [edit, setEdit] = useState<{ name: string; email: string; username: string; pw?: string } | null>(null);
  const [pw, setPw] = useState(false);
  const [roles, setRoles] = useState(false);
  const ps = presets(state);
  const pick = (id: string) => { setSelId(id); setEdit(null); if (window.innerWidth < 900) setTimeout(() => document.querySelector('.tm-detail')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30); };
  const submitAdd = (e: React.FormEvent) => { e.preventDefault(); const r = addMember(state, add.name, add.email, add.role); if (!r.startsWith('s_')) { toast(r); return; } setSelId(r); setAdd({ name: '', email: '', role: 'Interior Designer' }); };
  const pm = sel ? staffPerms(state, sel) : null;
  const isMe = sel && sel.id === staff.id;
  const first = sel ? String(sel.name).split(' ')[0] : '';
  return (
    <div className="wrap tmx">
      <div className="ph"><div><h1 className="ttl">Team &amp; roles</h1><p className="pmut">Who is in the studio and what each person can open and change.</p></div>{canManage && <button type="button" className="btn" onClick={() => setRoles(true)}>Edit roles</button>}</div>
      {canManage && <form className="card tm-add" autoComplete="off" onSubmit={submitAdd}>
        <h3>Add a team member</h3>
        <div className="tm-add-row">
          <input className="inp" required placeholder="Full name" aria-label="Full name" value={add.name} onChange={e => setAdd({ ...add, name: e.target.value })} />
          <input className="inp" type="email" required placeholder="Work email" aria-label="Work email" value={add.email} onChange={e => setAdd({ ...add, email: e.target.value })} />
          <select className="inp" aria-label="Starting access" value={add.role} onChange={e => setAdd({ ...add, role: e.target.value })}>{ps.map(([r, l]) => <option key={r} value={r}>{l} access</option>)}</select>
          <button type="submit" className="btn pri">Add</button>
        </div>
      </form>}
      {canManage && <div className="card tm-sec">
        <span className="ic-t"><Icon name="lock" size={15}/><b>Sign-in security</b> <span className="mut">· {team.filter(hasPw).length} of {team.length} people have a password</span></span>
        <label>Lock after <select className="inp" value={idleMinutes(state)} onChange={e => setIdle(Number(e.target.value), e.target.selectedOptions[0].textContent || '')}>{IDLE_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select> of no use</label>
      </div>}
      <div className="tm-grid">
        <section className="card tm-list">
          <h3>Team ({team.length})</h3>
          {team.map(st => { const p2 = staffPerms(state, st); const on = TEAM_AREAS.filter(a => areaLevel(p2, a) !== 'off').length; return (
            <button type="button" key={st.id} className={'tm-person' + (sel && st.id === sel.id ? ' on' : '')} aria-pressed={sel && st.id === sel.id} onClick={() => pick(st.id)}>
              <span className="tm-av">{initials(st.name)}</span>
              <span className="tm-pm"><b>{st.name}{st.id === staff.id && <em> (you)</em>}</b><small>{st.email}</small></span>
              <span className="tm-tag">{teamLabel(st)}<small>{on} of {TEAM_AREAS.length} areas{hasPw(st) ? ' · password set' : ' · no password'}</small></span>
            </button>
          ); })}
        </section>
        {sel && pm && <section className="card tm-detail">
          <div className="tm-head">
            {edit ? <form className="tm-edit" autoComplete="off" onSubmit={async e => { e.preventDefault(); const err = await editMember(state, staff, sel.id, edit.name, edit.email, edit.username, edit.pw || ''); if (err) { toast(err); return; } setEdit(null); }}>
              <input className="inp" required aria-label="Full name" placeholder="Full name" value={edit.name} onChange={e => setEdit({ ...edit, name: e.target.value })} />
              <input className="inp" type="email" required aria-label="Email" placeholder="Email" value={edit.email} onChange={e => setEdit({ ...edit, email: e.target.value })} />
              <input className="inp" required aria-label="Username" placeholder="Username" autoCapitalize="off" autoCorrect="off" spellCheck={false} title="Sign-in name: letters, numbers, dot, dash" value={edit.username} onChange={e => setEdit({ ...edit, username: e.target.value })} />
              {isMe && hasPw(sel) && edit.email.trim().toLowerCase() !== String(sel.email).toLowerCase() && <input className="inp" type="password" autoComplete="current-password" aria-label="Your current password" placeholder="Your current password (to keep it with the new email)" value={edit.pw || ''} onChange={e => setEdit({ ...edit, pw: e.target.value })} />}
              <span className="tm-btns"><button type="submit" className="btn sm pri">Save</button><button type="button" className="btn sm" onClick={() => setEdit(null)}>Cancel</button></span>
            </form> : <div className="tm-who">
              <h2>{sel.name}{canManage && <button type="button" className="linkbtn" onClick={() => setEdit({ name: sel.name, email: sel.email, username: staffUser(state, sel) })}>Edit name &amp; email</button>}</h2>
              <small>{sel.email}{staffUser(state, sel) && <> · username <b>{staffUser(state, sel)}</b></>}</small>
            </div>}
            <div className="tm-btns">
              {(canManage || isMe) && <button type="button" className={'btn sm' + (hasPw(sel) ? '' : ' pri')} onClick={() => setPw(true)}>{hasPw(sel) ? <><Icon name="lock" size={15}/>Change password</> : 'Set password'}</button>}
              {canManage && !isMe && <button type="button" className="btn sm danger" onClick={() => { if (window.confirm(`Remove ${sel.name} (${sel.email})?\n\nThey will no longer be able to use the app.`) && removeMember(state, sel, staff)) setSelId(staff.id); }}>Remove</button>}
            </div>
          </div>
          {!hasPw(sel) && <p className="tm-warn">{first} has no password yet, so they can’t sign in. {canManage && <>Tap <b>Set password</b> and tell them the password.</>}</p>}
          {canManage && <div className="tm-quick" role="group" aria-label="Quick set"><span>Quick set:</span>{ps.map(([r, l]) => { const lockSelf = isMe && !normPerm(getRoles(state)[r]).canManageTeam; return <button type="button" key={r} className={sel.role === r && !sel.perms ? 'on' : ''} aria-pressed={sel.role === r && !sel.perms} disabled={lockSelf} title={lockSelf ? 'You can’t remove your own Team access' : undefined} onClick={() => setPreset(sel, r)}>{l}</button>; })}</div>}
          <div className="tm-areas">
            {TEAM_AREAS.map(a => { const lv = areaLevel(pm, a); const lock = !canManage || (isMe && a.key === 'team'); return (
              <div className="tm-area" key={a.key}>
                <div><b>{a.label}</b><small>{a.help}</small></div>
                <div className={'tm-lvl' + (lock ? ' locked' : '')} role="group" aria-label={`${a.label} access`}>
                  <button type="button" className={lv === 'off' ? 'on off' : ''} aria-pressed={lv === 'off'} disabled={lock} onClick={() => setArea(sel, a.key, 'off')}>No access</button>
                  {a.flag && <button type="button" className={lv === 'view' ? 'on' : ''} aria-pressed={lv === 'view'} disabled={lock} onClick={() => setArea(sel, a.key, 'view')}>View</button>}
                  <button type="button" className={lv === 'edit' || (!a.flag && lv !== 'off') ? 'on' : ''} aria-pressed={lv === 'edit' || (!a.flag && lv !== 'off')} disabled={lock} onClick={() => setArea(sel, a.key, 'edit')}>{a.flag ? a.editLabel || 'Edit' : 'Yes'}</button>
                </div>
              </div>
            ); })}
            <div className="tm-area">
              <div><b>Money</b><small>What amounts they can see</small></div>
              <div className="tm-toggles">
                <label><input type="checkbox" checked={pm.canSeeMoney} disabled={!canManage} onChange={e => setFlag(sel, 'canSeeMoney', e.target.checked)} /> Estimate totals &amp; rates</label>
                <label><input type="checkbox" checked={pm.canSeeFinance} disabled={!canManage || !pm.canSeeMoney} onChange={e => setFlag(sel, 'canSeeFinance', e.target.checked)} /> Client payments, bills &amp; balances</label>
                <label><input type="checkbox" checked={Boolean(pm.canSeeBaseCost)} disabled={!canManage} onChange={e => setFlag(sel, 'canSeeBaseCost', e.target.checked)} /> Base cost &amp; margin</label>
              </div>
            </div>
            <div className="tm-area">
              <div><b>Records they see</b><small>Leads, clients and tasks</small></div>
              <div className={'tm-lvl' + (canManage ? '' : ' locked')} role="group" aria-label="Records they see">
                <button type="button" className={sel.scope !== 'All Records' ? 'on' : ''} aria-pressed={sel.scope !== 'All Records'} disabled={!canManage} onClick={() => setScope(sel, 'Assigned Only')}>Only theirs</button>
                <button type="button" className={sel.scope === 'All Records' ? 'on' : ''} aria-pressed={sel.scope === 'All Records'} disabled={!canManage} onClick={() => setScope(sel, 'All Records')}>Everyone's</button>
              </div>
            </div>
          </div>
          <p className="mut sm">Changes save straight away. Home is always on.{canManage ? '' : ' Only someone with Team & access → Manage can change this.'} Roles (the starting access for each person) are changed with <b>Edit roles</b> at the top.</p>
        </section>}
      </div>
      {pw && sel && <PwForm state={state} st={sel} me={staff} close={() => setPw(false)} />}
      {roles && <RolesEditor state={state} close={() => setRoles(false)} />}
    </div>
  );
}

function PwForm({ state, st, me, close }: { state: any; st: any; me: any; close: () => void }) {
  const [a, setA] = useState(''); const [b, setB] = useState(''); const [busy, setBusy] = useState(false);
  const save = async () => { if (busy) return; setBusy(true); const err = await setPassword(st, me, a, b); setBusy(false); if (err) { toast(err); return; } close(); };
  return (
    <Dialog title={`${hasPw(st) ? 'Change' : 'Set'} password — ${st.name}`} onClose={close}>
      <form onSubmit={e => { e.preventDefault(); save(); }}>
        <p className="mut">{st.name} signs in with <b>{st.email}</b> and this password, on any device. Tell them the password yourself — it is not shown again.</p>
        <div className="fgrid">
          <label className="fl wide"><small>New password (at least 6 characters)</small><input className="inp full" type="password" autoComplete="new-password" value={a} onChange={e => setA(e.target.value)} /></label>
          <label className="fl wide"><small>Type it again</small><input className="inp full" type="password" autoComplete="new-password" value={b} onChange={e => setB(e.target.value)} /></label>
        </div>
        <div className="dlg-acts sc-acts">
          <span>{hasPw(st) && !isTeamManager(state, st) && <button type="button" className="btn danger" onClick={() => { removePassword(st); close(); }}>Remove password</button>}</span>
          <span><button type="button" className="btn" onClick={close}>Cancel</button><button type="submit" className="btn pri" disabled={busy}>{busy ? 'Saving…' : 'Save password'}</button></span>
        </div>
      </form>
    </Dialog>
  );
}

/** Edit roles — the studio app's role editor: screens and abilities for each role, new roles, rename, delete. */
function RolesEditor({ state, close }: { state: any; close: () => void }) {
  const R = getRoles(state); const names = Object.keys(R);
  const load = (n: string | null) => { const pm: any = n && R[n] ? normPerm(R[n]) : normPerm({ tabs: ['dashboard'] }); return { name: n || '', tabs: pm.tabs as string[], ab: Object.fromEntries(ACCESS_ABILITIES.map(([k]) => [k, Boolean(pm[k])])) as Record<string, boolean> }; };
  const [cur, setCur] = useState<string | null>(names[0]);
  const [f, setF] = useState(() => load(names[0]));
  const pick = (n: string | null) => { setCur(n); setF(load(n)); };
  const isNew = cur === null; const admin = cur === 'Principal / Admin';
  const users = isNew ? 0 : (state.staff || []).filter((x: any) => x.role === cur && !x.perms).length;
  const save = () => { const err = saveRole(cur, f.name, rolePerm(f.tabs, f.ab)); if (err) { toast(err); return; } setCur(f.name.trim()); };
  const del = () => { const err = deleteRole(state, cur as string); if (err === 'cancel') return; if (err) { toast(err); return; } const left = names.filter(n => n !== cur); pick(left[0] || null); };
  return (
    <Dialog title="Edit roles" onClose={close} wide>
      <div className="seg sub role-tabs" role="tablist" aria-label="Roles">
        {names.map(n => <button type="button" role="tab" key={n} aria-selected={n === cur} className={n === cur ? 'on' : ''} onClick={() => pick(n)}>{n}</button>)}
        <button type="button" role="tab" aria-selected={isNew} className={isNew ? 'on' : ''} onClick={() => pick(null)}><Icon name="plus" size={16}/>New role</button>
      </div>
      <label className="fl wide"><small>Role name</small><input className="inp full" value={f.name} readOnly={admin} placeholder="e.g. Junior Designer" autoFocus={isNew} onChange={e => setF({ ...f, name: e.target.value })} /></label>
      <p className="mut sm">{isNew ? 'A new role. Tick what people with this role can see and do.' : `${users} person${users === 1 ? '' : 's'} use${users === 1 ? 's' : ''} this role. Changes apply to all of them (people with custom access are not affected).`}</p>
      <div className="acc-grid">
        <div><b className="acc-h">Screens they can open</b>
          {ACCESS_SCREENS.map(([k, l]) => <label key={k} className="chk-row"><input type="checkbox" checked={k === 'dashboard' || f.tabs.includes(k)} disabled={k === 'dashboard'} onChange={e => setF({ ...f, tabs: e.target.checked ? [...f.tabs, k] : f.tabs.filter(t => t !== k) })} /> {l}{k === 'dashboard' ? <small className="mut"> (always on)</small> : null}</label>)}
        </div>
        <div><b className="acc-h">What they can do</b>
          {ACCESS_ABILITIES.map(([k, l, h]) => <label key={k} className="chk-row"><input type="checkbox" checked={f.ab[k]} onChange={e => setF({ ...f, ab: { ...f.ab, [k]: e.target.checked } })} /> <span>{l}<small className="mut sm acc-help">{h}</small></span></label>)}
        </div>
      </div>
      <div className="dlg-acts">
        {!isNew && !admin && <button type="button" className="btn danger role-del" onClick={del}>Delete role</button>}
        <button type="button" className="btn" onClick={close}>Close</button>
        <button type="button" className="btn pri" onClick={save}>{isNew ? 'Create role' : 'Save role'}</button>
      </div>
    </Dialog>
  );
}
