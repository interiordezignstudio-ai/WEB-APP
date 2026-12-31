/* eslint-disable @typescript-eslint/no-explicit-any */
// A new device's starting studio — exactly what the studio app saves the first time it opens on a device
// (its createDefaultState plus the set-up it adds on first load), so "load from Google Drive" or the
// first-time admin password work the same here. Dates are counted from today, as in the studio app.
import { STARTER_CATALOG } from './catalogStarter';
import { engine } from './studio';
import * as store from './store';

const TEMPLATE: any = {
 "activeTab": "boq",
 "leadViewMode": "list",
 "activeStaffEmail": "girish@interiordezign.in",
 "activeBoqClientId": "c_1",
 "catalogDrawerOpen": true,
 "studioProfile": {
  "name": "Interior Dezign Studio",
  "gstin": "27AAECI4829K1Z4",
  "address": "Studio 402, Baner High Street Annex, Baner, Pune 411045",
  "bank": "HDFC Bank Baner • A/C: 50200048192831 • IFSC: HDFC0000148",
  "bannerDataUrl": "",
  "bankInfo": {
   "accName": "Interior Dezign Studio",
   "bankName": "HDFC Bank Baner",
   "accNo": "50200048192831",
   "ifsc": "HDFC0000148",
   "branch": "",
   "upi": ""
  },
  "bankShow": {
   "estimate": true,
   "invoice": true,
   "sitebill": true
  }
 },
 "staff": [
  {
   "id": "s_1",
   "name": "Girish Vispute",
   "email": "girish@interiordezign.in",
   "role": "Principal / Admin",
   "scope": "All Records"
  },
  {
   "id": "s_2",
   "name": "Rohan Deshpande",
   "email": "sales@interiordezign.in",
   "role": "Sales / BD Manager",
   "scope": "Assigned Only"
  },
  {
   "id": "s_3",
   "name": "Ananya Joshi",
   "email": "design@interiordezign.in",
   "role": "Interior Designer",
   "scope": "Assigned Only"
  },
  {
   "id": "s_4",
   "name": "Suresh Patil",
   "email": "site@interiordezign.in",
   "role": "Site Supervisor",
   "scope": "Assigned Only"
  },
  {
   "id": "s_5",
   "name": "Meera Gokhale",
   "email": "accounts@interiordezign.in",
   "role": "Accounts / Billing",
   "scope": "All Records"
  }
 ],
 "catalog": "@@CATALOG",
 "tasks": [
  {
   "id": "t_1",
   "title": "Confirm laser site measurement for Aundh 3BHK",
   "assigneeEmail": "sales@interiordezign.in",
   "dueDate": "@@D0",
   "done": false
  },
  {
   "id": "t_2",
   "title": "Present Option A, B & C 3-tier estimates to Chitale family",
   "assigneeEmail": "design@interiordezign.in",
   "dueDate": "@@D1",
   "done": false
  },
  {
   "id": "t_3",
   "title": "Inspect Gypsum false ceiling framing at Panchshil Towers",
   "assigneeEmail": "site@interiordezign.in",
   "dueDate": "@@D0",
   "done": false
  },
  {
   "id": "t_4",
   "title": "Share 40% Carcass stage GST invoice with Chitale family",
   "assigneeEmail": "accounts@interiordezign.in",
   "dueDate": "@@D2",
   "done": false
  }
 ],
 "leads": [
  {
   "id": "l_1",
   "name": "Vikramaditya Deshmukh",
   "phone": "9822045110",
   "location": "Baner (Lodha Belmondo)",
   "property": "4BHK",
   "budget": 3400000,
   "possession": "Ready / possession received",
   "source": "BNI",
   "stage": "Estimate Sent",
   "ownerEmail": "sales@interiordezign.in",
   "followup": "@@D-1",
   "notes": "Wants Italian marble cladding in living room & PU finish wardrobes.",
   "activities": [],
   "meetings": [],
   "requirements": {}
  },
  {
   "id": "l_2",
   "name": "Sneha & Aniket Joshi",
   "phone": "9850192834",
   "location": "Aundh (Westend Residences)",
   "property": "3BHK",
   "budget": 1950000,
   "possession": "Ready / possession received",
   "source": "Meta Ads",
   "stage": "Meeting Done",
   "ownerEmail": "sales@interiordezign.in",
   "followup": "@@D0",
   "notes": "Possession received. Needs modular kitchen + 3 bedrooms.",
   "activities": [],
   "meetings": [],
   "requirements": {}
  },
  {
   "id": "l_3",
   "name": "Dr. Prachi Kulkarni",
   "phone": "9764011223",
   "location": "Koregaon Park",
   "property": "3BHK",
   "budget": 2450000,
   "possession": "3–6 months",
   "source": "Referral",
   "stage": "Negotiation",
   "ownerEmail": "girish@interiordezign.in",
   "followup": "@@D1",
   "notes": "Comparing Hettich vs Blum tandem hardware.",
   "activities": [],
   "meetings": [],
   "requirements": {}
  }
 ],
 "clients": [
  {
   "id": "c_1",
   "name": "Rajesh & Madhuri Chitale",
   "phone": "9823077412",
   "address": "B-804, Panchshil Towers, Baner, Pune",
   "scope": "3BHK Turnkey Interior",
   "stage": "Modular Carcass & Carpentry",
   "driveUrl": "https://drive.google.com/drive/folders/1Chitale3BHKBanerStudioFolder",
   "salesOwner": "sales@interiordezign.in",
   "designOwner": "design@interiordezign.in",
   "siteOwner": "site@interiordezign.in",
   "billingOwner": "accounts@interiordezign.in"
  }
 ],
 "boqs": {
  "c_1": {
   "estimateNo": "EST-2026-041",
   "estimateDate": "@@D0",
   "validUntil": "@@D15",
   "clientName": "Rajesh & Madhuri Chitale",
   "clientContact": "9823077412",
   "siteAddress": "B-804, Panchshil Towers, Baner, Pune 411045",
   "activeVersion": "A",
   "approvedVersion": "",
   "versions": {
    "A": {
     "title": "Option A: Essential Laminate",
     "scopeOfWork": "Turnkey 3BHK Interior Execution with 1mm Matte Laminate finishes on BWP Marine Ply, Hettich soft-close hardware, and Saint-Gobain Gypsum false ceiling.",
     "includeGst": true,
     "rooms": [],
     "groups": []
    },
    "B": {
     "title": "Option B: Premium PU & Acrylic",
     "scopeOfWork": "Premium 3BHK Turnkey Package featuring High-Gloss Acrylic Modular Kitchen, Matte PU Duco Living Room Console, Sliding Profile Wardrobes, and WPC Louvered Ceiling Raft.",
     "includeGst": true,
     "rooms": []
    },
    "C": {
     "title": "Option C: Luxury Veneer & Custom",
     "scopeOfWork": "Bespoke Luxury 3BHK Residence with Natural Teak/Oak Veneer Paneling, Brass Inlays, Full PU Duco Finishes, Fluted Glass Wardrobes, Kalinga Quartz Countertop & Architectural COB Lighting.",
     "includeGst": true,
     "rooms": []
    }
   },
   "revisions": []
  }
 },
 "customEstimates": [],
 "invoices": [
  {
   "id": "inv_1",
   "invoiceNo": "IDS/26-27/014",
   "date": "@@D-5",
   "clientId": "c_1",
   "clientName": "Rajesh & Madhuri Chitale (Option B: Premium PU & Acrylic)",
   "milestone": "30% Booking & Design Advance",
   "taxType": "CGST_SGST",
   "taxableAmount": 144600,
   "status": "Paid",
   "paidDate": "@@D-5"
  }
 ],
 "trades": [
  {
   "id": "trd_1",
   "name": "Carpenter"
  },
  {
   "id": "trd_2",
   "name": "Electrician"
  },
  {
   "id": "trd_3",
   "name": "Plumber"
  },
  {
   "id": "trd_4",
   "name": "Painter"
  },
  {
   "id": "trd_5",
   "name": "POP / false ceiling"
  },
  {
   "id": "trd_6",
   "name": "Tiler / mason"
  },
  {
   "id": "trd_7",
   "name": "Fabricator"
  },
  {
   "id": "trd_8",
   "name": "Glass & aluminium"
  },
  {
   "id": "trd_9",
   "name": "Ply & laminate supplier"
  },
  {
   "id": "trd_10",
   "name": "Hardware supplier"
  },
  {
   "id": "trd_11",
   "name": "Modular kitchen vendor"
  },
  {
   "id": "trd_12",
   "name": "Granite / marble"
  },
  {
   "id": "trd_13",
   "name": "Helper"
  },
  {
   "id": "trd_14",
   "name": "Transport"
  }
 ],
 "flags": {
  "adminGirishVispute": true
 },
 "waTemplates": [
  {
   "id": "wa_intro",
   "title": "First reply to a new enquiry",
   "body": "Hi {first_name}, this is {staff} from {studio}, Pune.\nThank you for your enquiry about interiors for your {property} in {area}.\nWhen is a good time for a 5-minute call? We can also share photos of our recent projects."
  },
  {
   "id": "wa_work",
   "title": "Our past work (photos & videos)",
   "body": "Hi {first_name}, here are photos and videos of homes we have designed and built:\n{work_link}\nHappy to show you more at our studio or on a call.\n– {staff}, {studio}"
  },
  {
   "id": "wa_missed",
   "title": "Tried calling, no answer",
   "body": "Hi {first_name}, {staff} here from {studio}.\nI tried calling you about your home interiors but couldn't reach you. Please let me know a convenient time to call, or just reply here."
  },
  {
   "id": "wa_meet_confirm",
   "title": "Meeting confirmed",
   "body": "Hi {first_name}, your {meeting_type} with {studio} is confirmed for {meeting_time}.\nPlace: {meeting_place}\nIf you need to change the time, just reply here.\n– {staff}"
  },
  {
   "id": "wa_meet_remind",
   "title": "Meeting reminder",
   "body": "Hi {first_name}, a quick reminder of our {meeting_type} on {meeting_time}.\nPlace: {meeting_place}\nSee you then!\n– {staff}, {studio}"
  },
  {
   "id": "wa_noshow",
   "title": "Missed meeting, rebook",
   "body": "Hi {first_name}, we missed you at the {meeting_type} today. No problem at all. Please share a day and time that suits you and we'll book it again.\n– {staff}, {studio}"
  },
  {
   "id": "wa_estimate",
   "title": "Estimate shared",
   "body": "Hi {first_name}, as discussed, please find your interior estimate for {estimate_amount}.\nIt covers materials, finishes and the work schedule. Happy to walk you through it on a call.\n– {staff}, {studio}"
  },
  {
   "id": "wa_estimate_fu",
   "title": "Estimate follow-up",
   "body": "Hi {first_name}, did you get a chance to go through the estimate?\nIf you would like any change in scope, materials or budget, we can revise it. When can we discuss?\n– {staff}, {studio}"
  },
  {
   "id": "wa_onboard",
   "title": "Welcome — project booked",
   "body": "Hi {first_name}, welcome to {studio}! 🎉\nWe have received your token payment of {amount} on {pay_date}. Thank you for trusting us with your home.\nYour designer {designer} will call you to fix the site measurement.\n– {staff}, {studio}"
  },
  {
   "id": "wa_c_received",
   "title": "Payment received — thank you",
   "body": "Hi {first_name}, we have received your payment of {amount} on {pay_date} ({pay_mode}). {ref}\nThank you!\n– {staff}, {studio}"
  },
  {
   "id": "wa_v_paid",
   "for": "vendor",
   "title": "Payment made",
   "body": "Namaste {first_name}, we have paid you {amount} on {pay_date} by {pay_mode} for {work} — {project}. {ref}\nPlease check and confirm.\n– {staff}, {studio}"
  },
  {
   "id": "wa_v_site",
   "for": "vendor",
   "title": "Work at site",
   "body": "Namaste {first_name}, please come to site for {work}.\nSite: {site_address}\nCall me if you need anything.\n– {staff}, {studio}"
  },
  {
   "id": "wa_address",
   "title": "Studio address / visit us",
   "body": "Hi {first_name}, you are welcome to visit our studio to see material samples and finished work.\n📍 {studio_address}\nPlease let me know when you plan to come so I can be there.\n– {staff}"
  }
 ],
 "waTplVersion": 3,
 "money": [
  {
   "id": "mi_inv_1",
   "dir": "in",
   "auto": true,
   "invoiceId": "inv_1",
   "date": "@@D-5",
   "amount": 170628,
   "clientId": "c_1",
   "kind": "Milestone",
   "mode": "Bank transfer",
   "ref": "",
   "note": "Bill IDS/26-27/014 · 30% Booking & Design Advance",
   "by": "girish@interiordezign.in",
   "createdAt": "@@NOW"
  }
 ],
 "vendors": [],
 "moneySynced": true,
 "siteBills": [],
 "siteRates": [
  {
   "id": "sr_1",
   "desc": "Floor tile laying (incl. adhesive)",
   "unit": "sq ft",
   "clientRate": 70,
   "labourRate": 40
  },
  {
   "id": "sr_2",
   "desc": "Wall tile / dado fixing",
   "unit": "sq ft",
   "clientRate": 80,
   "labourRate": 45
  },
  {
   "id": "sr_3",
   "desc": "Skirting fixing",
   "unit": "rft",
   "clientRate": 45,
   "labourRate": 25
  },
  {
   "id": "sr_4",
   "desc": "Gypsum false ceiling",
   "unit": "sq ft",
   "clientRate": 95,
   "labourRate": 50
  },
  {
   "id": "sr_5",
   "desc": "POP punning",
   "unit": "sq ft",
   "clientRate": 35,
   "labourRate": 20
  },
  {
   "id": "sr_6",
   "desc": "Painting — putty + primer + 2 coats",
   "unit": "sq ft",
   "clientRate": 30,
   "labourRate": 14
  },
  {
   "id": "sr_7",
   "desc": "Wardrobe / unit carpentry labour",
   "unit": "sq ft",
   "clientRate": 260,
   "labourRate": 160
  },
  {
   "id": "sr_8",
   "desc": "Electrical point (new)",
   "unit": "nos",
   "clientRate": 650,
   "labourRate": 300
  },
  {
   "id": "sr_9",
   "desc": "Plumbing point (new)",
   "unit": "nos",
   "clientRate": 900,
   "labourRate": 450
  },
  {
   "id": "sr_10",
   "desc": "Granite platform fixing",
   "unit": "rft",
   "clientRate": 250,
   "labourRate": 120
  },
  {
   "id": "sr_11",
   "desc": "Wallpaper fixing (labour)",
   "unit": "sq ft",
   "clientRate": 25,
   "labourRate": 12
  },
  {
   "id": "sr_12",
   "desc": "Demolition / hacking",
   "unit": "sq ft",
   "clientRate": 30,
   "labourRate": 18
  },
  {
   "id": "sr_13",
   "desc": "Debris removal",
   "unit": "lump sum",
   "clientRate": 3500,
   "labourRate": 2500
  }
 ],
 "posts": [],
 "selCats": [
  {
   "id": "sc_1",
   "name": "Lights"
  },
  {
   "id": "sc_2",
   "name": "Tiles & flooring"
  },
  {
   "id": "sc_3",
   "name": "Sanitaryware & CP fittings"
  },
  {
   "id": "sc_4",
   "name": "Hardware & handles"
  },
  {
   "id": "sc_5",
   "name": "Laminates & veneers"
  },
  {
   "id": "sc_6",
   "name": "Paint shades & wallpaper"
  },
  {
   "id": "sc_7",
   "name": "Fabric & upholstery"
  },
  {
   "id": "sc_8",
   "name": "Countertops & stone"
  },
  {
   "id": "sc_9",
   "name": "Appliances"
  },
  {
   "id": "sc_10",
   "name": "Furniture & decor"
  },
  {
   "id": "sc_11",
   "name": "Glass & mirrors"
  },
  {
   "id": "sc_12",
   "name": "Other"
  }
 ]
};

const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().split('T')[0]; };
/** Same as the studio app's normalizeStarterCatalogItem: Option A material ≈ 68% of the rate, the rest labour. */
function starterItem(item: any) {
  const rate = Number(item.sellingRate) || 0; const mat = Math.round(rate * 0.68);
  return Object.assign({ specs: '', specsB: '', specsC: '', materialRate: mat, labourRate: Math.max(0, rate - mat), materialRateB: 0, labourRateB: 0, rateB: 0, materialRateC: 0, labourRateC: 0, rateC: 0 }, item);
}
function fill(x: any, now: string): any {
  if (Array.isArray(x)) return x.map(v => fill(v, now));
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, fill(v, now)]));
  if (x === '@@NOW') return now;
  if (x === '@@CATALOG') return STARTER_CATALOG.map(i => starterItem(JSON.parse(JSON.stringify(i))));
  if (typeof x === 'string' && x.startsWith('@@D')) return day(Number(x.slice(3)));
  return x;
}
export const firstRunState = () => fill(TEMPLATE, new Date().toISOString());

/** Only when this device has no studio data at all: save the starting studio. Never touches existing data. */
export function seedNewDevice(): boolean {
  const E = engine(); if (!E) return false;
  try {
    if (store.getItem(E.STORAGE_KEY)) return false;
    const s = firstRunState();
    const uni = store.getItem(E.UNIVERSAL_CATALOG_KEY);
    let saved: any = null; try { saved = uni ? JSON.parse(uni) : null; } catch { /* ignore */ }
    if (Array.isArray(saved) && saved.length) s.catalog = saved; // a catalog already on this device wins, as in the studio app
    else store.setItem(E.UNIVERSAL_CATALOG_KEY, JSON.stringify(s.catalog));
    localStorage.setItem(E.STARTER_SEEDED_KEY, '1');
    store.setItem(E.STORAGE_KEY, JSON.stringify(s));
    return true;
  } catch { return false; }
}
