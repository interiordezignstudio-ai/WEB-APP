export type MetricUnit = 'mm' | 'm';
export type LengthDraft = { raw: string; width?: string; unit: MetricUnit };

// Convert both outputs from the metric input, never from a rounded display value.
export function convertLength({raw, unit}: LengthDraft) {
  const value = raw.trim();
  if (!value || value === '.') return null;
  // Allow a decimal point, and grouped numbers copied from Indian or Western drawings.
  if (!/^(?:(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d*)?|\.\d+)$/.test(value)) {
    return {error:'Enter a positive length or zero, using a dot for decimals.'} as const;
  }
  const mm = Number(value.replace(/,/g,'')) * (unit === 'm' ? 1000 : 1);
  if (!Number.isFinite(mm) || mm > Number.MAX_SAFE_INTEGER) return {error:'This length is too large.'} as const;
  if (mm > 0 && mm < 0.000001) return {error:'Use a length of at least 0.000001 mm.'} as const;
  const decimal = (v:number, digits:number) =>
    v && v < 0.001 ? v.toFixed(12).replace(/0+$/, '') : String(Number(v.toFixed(digits)));
  return {inches:decimal(mm / 25.4, 4), feet:decimal(mm / 304.8, 6)} as const;
}

// Accept plan labels like "3.6 × 4.2 m" and "3600mm x 4200mm" in one paste.
// Each draft uses a single unit. Mixed-unit labels stay visible for correction.
export function readPlanLabel(text:string, fallback:MetricUnit):LengthDraft | null {
  const match = /^\s*([\d,.]+)\s*(mm|m)?\s*[x×*]\s*([\d,.]+)\s*(mm|m)?\s*$/i.exec(text);
  if (!match) return null;
  const [, raw, a, width, b] = match;
  if (a && b && a.toLowerCase() !== b.toLowerCase()) return null;
  const unit = (a || b || fallback).toLowerCase() as MetricUnit;
  return {raw,width,unit};
}

export function convertPlan({raw,width='',unit}:LengthDraft) {
  const l=convertLength({raw,unit});
  const w=convertLength({raw:width,unit});
  const error=l?.error || w?.error;
  const valid=!error && (!raw.trim() || l) && (!width.trim() || w);
  const pair=!!l && !!w && !error;
  const joined=(key:'inches'|'feet')=>valid ? [l?.[key],w?.[key]].filter(Boolean).join(' × ') || undefined : undefined;
  return {inches:joined('inches'),feet:joined('feet'),pair,error,lengthError:!!l?.error,widthError:!!w?.error};
}
