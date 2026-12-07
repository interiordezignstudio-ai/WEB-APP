/* Interior Dezign Studio OS — shared data engine (v1)
 * Used by the studio app (index.html) and the new app (/v2/). Both must read, save,
 * back up and sync your data in exactly the same way, so this code lives in one place.
 * Moved here unchanged from index.html. Do not change storage keys or merge rules
 * without a migration: every device and every saved backup depends on them.
 */
(function () {
      'use strict';

      const STORAGE_KEY = 'interior_dezign_studio_os_v5_clean_boq';
      const UNIVERSAL_CATALOG_KEY = 'interior_dezign_universal_catalog_v1';
      const STARTER_SEEDED_KEY = 'interior_dezign_starter_catalog_seeded_v1';
      const BANNER_KEY = 'interior_dezign_brand_banner_v1';
      const SKIP_STAMP = new Set(['activeTab', 'activeBoqClientId', 'activeClientId', 'hubTab', 'hubOpen', 'hubFilter', 'hubSearch', 'billFilter', 'leadSourceFilter', 'teamEditId', 'attView', 'leadViewMode', 'catalogDrawerOpen', 'catalogCategoryFilter', 'catalogTierView', 'catalogSegment', 'quickBoq', 'teamSel', 'leadSort', 'activeStaffEmail', 'boqSeparateRates']);
      const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
      function recordsOf(data) {
        const out = [];
        Object.keys(data || {}).forEach(k => {
          if (SKIP_STAMP.has(k)) return;
          const v = data[k];
          if (Array.isArray(v)) { v.forEach(r => { if (isObj(r) && r.id) out.push([k + '|' + r.id, r]); }); return; }
          if (isObj(v)) {
            const vals = Object.values(v);
            if (vals.length && vals.every(isObj)) Object.keys(v).forEach(sk => out.push([k + '|' + sk, v[sk]]));
            else out.push([k + '|', v]);
          }
        });
        return out;
      }
      const recJson = r => { const m = r._mt; r._mt = undefined; const j = JSON.stringify(r); r._mt = m; if (m === undefined) delete r._mt; return j; };
      function backupKeys() {
        const out = {};
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (!k || FULL_BACKUP_SKIP.has(k)) continue;
          if (k.startsWith('interior_dezign') || k.startsWith('ids_')) out[k] = localStorage.getItem(k);
        }
        return out;
      }
      function backupSummary(mainJson) {
        let d = {}; try { d = JSON.parse(mainJson || '{}') || {}; } catch (e) { /* unreadable */ }
        const n = v => Array.isArray(v) ? v.length : (v && typeof v === 'object' ? Object.keys(v).length : 0);
        return { leads: n(d.leads), clients: n(d.clients), estimates: n(d.boqs), bills: n(d.invoices), tasks: n(d.tasks), vendors: n(d.vendors), staff: n(d.staff) };
      }
      const FULL_BACKUP_FORMAT = 'ids-full-backup';
      const FULL_BACKUP_SKIP = new Set(['interior_dezign_cloud_token_v1', 'ids_github_key', 'ids_relay_admin', 'ids_session']);
      const LOCAL_UI_KEYS = ['activeTab', 'activeBoqClientId', 'activeClientId', 'hubTab', 'hubOpen', 'hubFilter', 'hubSearch',
        'billFilter', 'leadSourceFilter', 'teamEditId', 'attView', 'leadViewMode', 'catalogDrawerOpen', 'catalogCategoryFilter', 'catalogTierView', 'catalogSegment', 'quickBoq', 'teamSel', 'leadSort', 'activeStaffEmail', 'boqSeparateRates'];
      const CLOUD_CFG_KEY = 'interior_dezign_cloud_cfg_v1';
      const CLOUD_BASE_KEY = 'interior_dezign_cloud_base_v1';
      const CLOUD_TOKEN_KEY = 'interior_dezign_cloud_token_v1';
      function hashStr(str) {
        let h = 0;
        for (let i = 0; i < str.length; i++) h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
        return 'h' + (h >>> 0).toString(36) + ':' + str.length;
      }
      function baseForStorage(json) {
        // keep the (large) banner image out of the saved base copy — only its fingerprint is needed
        try {
          const o = JSON.parse(json);
          if (o.studioProfile && o.studioProfile.bannerDataUrl) o.studioProfile.bannerDataUrl = hashStr(o.studioProfile.bannerDataUrl);
          return JSON.stringify(o);
        } catch (e) { return json; }
      }
      // ---------- 3-way merge: combines this device's edits with edits made on other devices ----------
      const jEq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
      const isPlainObj = o => o !== null && typeof o === 'object' && !Array.isArray(o);
      const isIdArray = a => Array.isArray(a) && a.every(x => isPlainObj(x) && (typeof x.id === 'string' || typeof x.id === 'number'));

      function mergeIdArrays(base, local, remote, preferRemote) {
        const bMap = new Map((base || []).map(x => [x.id, x]));
        const lMap = new Map(local.map(x => [x.id, x]));
        const rMap = new Map(remote.map(x => [x.id, x]));
        const out = [];
        const front = [];
        local.forEach(l => {
          const id = l.id;
          if (rMap.has(id)) { out.push(merge3(bMap.get(id), l, rMap.get(id), preferRemote)); return; }
          if (bMap.has(id)) { if (!jEq(l, bMap.get(id))) out.push(l); return; } // removed on another device unless edited here
          out.push(l); // added here
        });
        remote.forEach((r, idx) => {
          const id = r.id;
          if (lMap.has(id)) return;
          if (bMap.has(id)) { if (!jEq(r, bMap.get(id))) out.push(r); return; } // removed here unless edited elsewhere
          if (idx < remote.length / 2) front.push(r); else out.push(r); // added on another device
        });
        return front.concat(out);
      }

      function merge3(base, local, remote, preferRemote) {
        if (jEq(local, remote)) return local;
        if (jEq(local, base)) return remote;
        if (jEq(remote, base)) return local;
        if (isIdArray(local) && isIdArray(remote) && (base === undefined || isIdArray(base))) return mergeIdArrays(base, local, remote, preferRemote);
        if (isPlainObj(local) && isPlainObj(remote)) {
          // a record changed on both devices: the one edited most recently wins where they disagree
          if (local._mt || remote._mt) preferRemote = (Number(remote._mt) || 0) > (Number(local._mt) || 0);
          const out = {};
          const b = isPlainObj(base) ? base : {};
          new Set([...Object.keys(local), ...Object.keys(remote)]).forEach(k => {
            const v = merge3(b[k], local[k], remote[k], preferRemote);
            if (v !== undefined) out[k] = v;
          });
          return out;
        }
        return preferRemote ? remote : local; // both devices changed the same value: the most recent edit wins
      }

      function mergeCloudData(baseJson, local, remote, preferRemote) {
        let base;
        try { base = baseJson ? JSON.parse(baseJson) : undefined; } catch (e) { base = undefined; }
        // compare banner images by fingerprint
        const bL = local.studioProfile && local.studioProfile.bannerDataUrl || '';
        const bR = remote.studioProfile && remote.studioProfile.bannerDataUrl || '';
        if (local.studioProfile) local.studioProfile.bannerDataUrl = bL ? hashStr(bL) : '';
        if (remote.studioProfile) remote.studioProfile.bannerDataUrl = bR ? hashStr(bR) : '';
        const merged = merge3(base, local, remote, preferRemote);
        if (merged.studioProfile) {
          const m = merged.studioProfile.bannerDataUrl;
          merged.studioProfile.bannerDataUrl = m === (bL ? hashStr(bL) : '') ? bL : bR;
        }
        if (local.studioProfile) local.studioProfile.bannerDataUrl = bL;
        if (remote.studioProfile) remote.studioProfile.bannerDataUrl = bR;
        return merged;
      }

      window.IDSEngine = Object.freeze({
        version: 1,
        STORAGE_KEY, UNIVERSAL_CATALOG_KEY, STARTER_SEEDED_KEY, BANNER_KEY, SKIP_STAMP, isObj, recordsOf, recJson, backupKeys, backupSummary, FULL_BACKUP_FORMAT, FULL_BACKUP_SKIP, LOCAL_UI_KEYS, CLOUD_CFG_KEY, CLOUD_BASE_KEY, CLOUD_TOKEN_KEY, hashStr, baseForStorage, jEq, isPlainObj, isIdArray, mergeIdArrays, merge3, mergeCloudData
      });
})();
