import type { ConditionFactor, ConditionSummary } from '@/domain/scan';

/**
 * Rule-based condition summary from the user's own "Minus / Defects" text.
 * Keyword rules in English and Indonesian. This is deliberately simple and
 * transparent. It is NOT an AI assessment, and the UI says so.
 */
interface Rule {
  label: string;
  impact: number;
  pattern: RegExp;
}

const RULES: Rule[] = [
  { label: 'Cracked screen or body', impact: -0.18, pattern: /(crack|retak|pecah|shatter)/ },
  { label: 'Not fully working', impact: -0.15, pattern: /(not working|doesn'?t work|does not work|tidak berfungsi|ga berfungsi|mati total|dead|faulty|malfunction|rusak|error)/ },
  { label: 'Broken parts', impact: -0.1, pattern: /(broken|patah|copot)/ },
  { label: 'Engine needs attention', impact: -0.1, pattern: /(engine|mesin|rembes|oil leak|bocor oli|smoke|asap|overheat)/ },
  { label: 'Replaced / non-original parts', impact: -0.08, pattern: /(replaced|diganti|ganti|non.?original|aftermarket|\bkw\b|refurb)/ },
  { label: 'Button issues', impact: -0.06, pattern: /(button|tombol)/ },
  { label: 'Dents', impact: -0.06, pattern: /(dent|penyok|peyok|bent)/ },
  { label: 'Battery wear', impact: -0.06, pattern: /(battery|baterai|batre|\bbh\b|boros)/ },
  { label: 'Repaint or body damage', impact: -0.05, pattern: /(repaint|cat ulang|paint|body damage)/ },
  { label: 'Scratches or scuffs', impact: -0.05, pattern: /(scratch|lecet|baret|scuff|gores)/ },
  { label: 'Modified', impact: -0.04, pattern: /(modif|modified|custom)/ },
  { label: 'Missing box or accessories', impact: -0.03, pattern: /(no box|without box|tanpa dus|no charger|batangan|missing|hilang)/ },
];

const NO_DEFECTS = /(no defects?|no minus|no issues?|no problems?|tidak ada (minus|cacat|kerusakan)|tanpa minus|mulus|like new|flawless|perfect|sempurna|normal semua|all good)/;

/** True when a match is negated just before it, e.g. "no scratches" or "tanpa lecet". */
const isNegated = (text: string, index: number) =>
  /(\bno|\bnot|\btidak|\btanpa|\bwithout|\bbelum pernah|\bnever)\s+(\w+\s+)?$/.test(text.slice(Math.max(0, index - 18), index));

export function assessCondition(defectsText: string): ConditionSummary {
  const text = defectsText.toLowerCase();
  const factors: ConditionFactor[] = [];

  for (const rule of RULES) {
    const m = rule.pattern.exec(text);
    if (m && !isNegated(text, m.index)) {
      // Battery: a stated low battery health (e.g. "BH 76%") is a bigger hit.
      let impact = rule.impact;
      if (rule.label === 'Battery wear') {
        const bh = /(?:bh|battery health|kesehatan baterai)\D{0,6}(\d{2})/.exec(text);
        if (bh && Number(bh[1]) < 80) impact = -0.1;
        if (bh && Number(bh[1]) >= 90) impact = -0.02;
      }
      factors.push({ label: rule.label, impact });
    }
  }

  const saysNoDefects = NO_DEFECTS.test(text);
  if (factors.length === 0 && saysNoDefects) {
    return {
      grade: 'Excellent',
      factors: [{ label: 'No defects reported', impact: 0.03 }],
      multiplier: 1.03,
      explanation: 'You reported no defects, so the estimate sits slightly above the typical used price.',
    };
  }

  if (factors.length === 0) {
    return {
      grade: 'Good',
      factors: [{ label: 'Minor wear (general)', impact: -0.03 }],
      multiplier: 0.97,
      explanation:
        "We couldn't match specific defects in your description, so we applied a small general adjustment for normal wear.",
    };
  }

  const multiplier = Math.max(0.55, factors.reduce((m, f) => m * (1 + f.impact), 1));
  const grade = multiplier >= 0.9 ? 'Good' : multiplier >= 0.8 ? 'Fair' : 'Needs repair';
  const pct = Math.round((1 - multiplier) * 100);
  return {
    grade,
    factors,
    multiplier,
    explanation: `The defects you described lower the expected price by about ${pct}% compared with similar items in good condition.`,
  };
}
