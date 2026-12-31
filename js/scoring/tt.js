// UCG Trampoline & Tumbling (UCG T&T Code of Points v3.41): difficulty (DD)
// totals plus each level's routine requirements. A routine that misses a
// requirement gets a 2.0 deduction from the chair of the panel, so the planner
// flags those instead of computing a score.
export const round1 = (n) => Math.round(n * 10) / 10;
const isFilled = (s) => !!(s && (String(s.name || '').trim() || s.notation || s.dd !== '' && s.dd != null && s.dd !== undefined));
// Repeat matching ignores case, spaces and punctuation, but not fractions: "¾ front
// somersault" and "front somersault" are different skills (¾ -> 3/4 -> "34").
const FRACTIONS = { '½': '1/2', '¼': '1/4', '¾': '3/4' };
export const skillKey = (name) =>
  String(name || '').toLowerCase().replace(/[½¼¾]/g, (c) => FRACTIONS[c]).replace(/[^a-z0-9]/g, '');

export const TRAMP_SKILLS = 10;
export const PASS_SIZES = {
  dmt: { nf: [2, 2], if: [2, 2], hf: [2, 2] },
  tu: { nf: [[4, 7], [4, 7]], if: [[5, 8], [8, 8]], hf: [[8, 8], [8, 8]] },
};

// New Flyers trampoline: up to 2 of these (anything else must be 0.4 or less).
const NF_TRAMP_LIST = ['porpoise', 'front tuck', 'front pike', 'front straight', 'back pullover to back', 'back tuck', 'back pike', 'back straight', 'barani tuck', 'barani pike', 'barani straight',
  'front somersault', 'back somersault', 'barani', 'pullover'];

/**
 * Quarter somersaults in a FIG trampoline / double mini notation ("40o" = 4,
 * "800<" = 8, "12001" = 12): the leading number, followed by one twist digit
 * per somersault.
 */
export function quarterSomersaults(notation) {
  // "-" is a 0 twist digit ("4-o" pullover to back, "2-o" full-in).
  const digits = String(notation || '').replace(/-/g, '0').replace(/[^0-9]/g, '');
  for (const len of [1, 2]) {
    const q = Number(digits.slice(0, len));
    const rest = digits.length - len;
    if (q && rest === Math.max(1, Math.round(q / 4))) return q;
  }
  return 0;
}
// With no FIG shorthand, recognize a full (360°+) somersault by its name.
const FLIP_NAME = /somersault|salto|\b(back|front) (tuck|pike|straight|layout)|barani|rudy|randy|\bfull\b(?! turn)|ball ?out|cody|porpoise|double|triple|half-in|full-in|\b1 1\/4\b/i;
const NOT_FLIP = /jump|drop|turn\b|seat|swivel|return|cradle|cruise|3\/4/i;
// Tuck, pike and straddle jumps (0.1 DD since the 11/2026 charts).
const POSITION_JUMP = /^(tuck|pike|straddle) jump$/i;
export const isPositionJump = (s) => POSITION_JUMP.test(String(s.name || '').trim()) || ['--o', '-->', 'Straddle'].includes(s.notation);
export const isSalto = (s) => {
  const q = quarterSomersaults(s.notation);
  if (q) return q >= 4;
  return FLIP_NAME.test(s.name || '') && !NOT_FLIP.test(s.name || '');
};

// Tumbling: a salto is any skill that isn't a roundoff, handspring, whip, jump, roll,
// cartwheel, walkover or flyspring (FIG tumbling notation doesn't mark saltos apart).
const TU_NOT_SALTO = /round ?-?off|handspring|whip|jump|rebound|roll|cartwheel|walkover|flyspring|extension/i;
export const isTumblingSalto = (s) =>
  !TU_NOT_SALTO.test(s.name || '') && (FLIP_NAME.test(s.name || '') || /\bfull|twist|aerial/i.test(s.name || '') || s.dd >= 0.5);

function items(list) {
  return (list || []).map((s, idx) => ({
    idx,
    name: String(s?.name || '').trim(),
    notation: s?.notation || '',
    skillId: s?.skillId || '',
    dd: s?.dd === '' || s?.dd == null ? 0 : Number(s.dd) || 0,
    status: isFilled(s) ? 'counting' : 'blank',
  }));
}

// What a row is called: its name, or its shorthand when it has no name.
const rowKey = (s) => skillKey(s.name) || skillKey(s.notation);
// Two trampoline rows sharing one of these are the same skill: the name, or the skill list entry
// (the example routines' "Back Tuck" is the list's "Back somersault tuck"). Never the shorthand
// of a named row: a front and a back tuck are both 40o.
const repeatKeys = (s) => [rowKey(s) && `name:${rowKey(s)}`, s.skillId && `id:${s.skillId}`].filter(Boolean);

/** Individual or synchro trampoline: 10 skills. */
export function scoreTramp(level, skills = []) {
  const it = items(skills);
  const warnings = [];
  const seen = new Map(); // key -> the first row of that skill
  const repeatedOnce = new Set(); // first rows of the skills New Flyers have repeated already
  for (const s of it) {
    if (s.status === 'blank') continue;
    const keys = repeatKeys(s);
    const matches = keys.filter((k) => seen.has(k)).map((k) => seen.get(k));
    const first = matches.length ? Math.min(...matches) : s.idx;
    // A repeat's own keys count too: a third row may share its name only with the second.
    for (const k of keys) if (!seen.has(k)) seen.set(k, first);
    if (!matches.length) continue;
    // New Flyers (CoP 2.2.1.4): a 0.0 skill or a position jump may be repeated once.
    if (level === 'nf' && (s.dd === 0 || isPositionJump(s)) && !repeatedOnce.has(first)) repeatedOnce.add(first);
    else {
      s.status = 'repeat';
      s.repeatOf = first;
      if (rowKey(s) !== rowKey(it[first])) s.repeatWhy = 'listed';
    }
  }
  const counting = it.filter((s) => s.status === 'counting');
  const total = round1(counting.reduce((t, s) => t + s.dd, 0));
  const filled = it.filter((s) => s.status !== 'blank');
  if (filled.length && filled.length !== TRAMP_SKILLS) warnings.push(`A trampoline routine is ${TRAMP_SKILLS} skills (${filled.length} listed).`);
  if (it.some((s) => s.status === 'repeat')) warnings.push('Repeated skills get no difficulty and a 2.0 penalty.');
  if (level === 'nf') {
    const listed = counting.filter((s) => s.dd > 0.4);
    // The list names single saltos (0.5-0.6): "Barani-out" or "Barani ball out" only start like one.
    const offList = listed.filter((s) => s.dd > 0.6 || !NF_TRAMP_LIST.some((n) => skillKey(s.name).startsWith(skillKey(n))));
    for (const s of [...offList, ...listed.slice(2)]) s.flag = 'over';
    if (listed.length > 2) warnings.push(`New Flyers: only 2 skills above 0.4 DD (from the allowed salto list); this routine has ${listed.length}.`);
    if (offList.length) warnings.push(`New Flyers: skills above 0.4 DD must be single saltos from the allowed list (0.5-0.6 DD: porpoise, front/back somersaults, back pullover to back, barani). Check: ${offList.map((s) => s.name || s.notation).join(', ')}.`);
  }
  if (level === 'if') {
    const over = counting.filter((s) => s.dd > 0.8);
    for (const s of over) s.flag = 'over';
    if (over.length) warnings.push('Intermediate Flyers: skills may be at most 0.8 DD.');
    const flips = counting.filter(isSalto).length;
    if (filled.length && flips < 3) warnings.push(`Intermediate Flyers: at least 3 skills with a full (360°) somersault; this routine has ${flips}.`);
    if (total > 5.0) warnings.push(`Intermediate Flyers: routine DD may not exceed 5.0 (this one is ${total.toFixed(1)}).`);
  }
  if (level === 'hf' && filled.length && total < 4.5) warnings.push(`High Flyers: routine DD must be at least 4.5 (this one is ${total.toFixed(1)}).`);
  return { items: it, total, warnings, sv: filled.length ? total : null, totals: [['Total DD', total]] };
}

/**
 * Double mini or tumbling: two passes. starts: double mini only, whether each
 * pass's first skill is a 'mounter' (the default) or a 'spotter'.
 */
export function scorePasses(event, level, passes = [[], []], starts = []) {
  const ps = [0, 1].map((p) => items(passes[p]));
  const warnings = [];
  // Double mini: a skill repeated in the same position (mounter/spotter/dismount) gets no difficulty.
  // A mounter in one pass and a spotter in the other are different positions.
  if (event === 'dmt') {
    const sameStart = (starts[0] || 'mounter') === (starts[1] || 'mounter');
    for (const pos of sameStart ? [0, 1] : [1]) {
      const a = ps[0][pos];
      const b = ps[1][pos];
      // (A repeated 0.0 skill, like a doggy drop, loses nothing, so it isn't flagged.)
      if (!a || !b || a.status === 'blank' || b.status === 'blank' || !(b.dd > 0)) continue;
      // The same name, or the same skill list entry under two names (as on trampoline).
      const sameName = rowKey(a) === rowKey(b);
      if (sameName || (a.skillId && a.skillId === b.skillId)) {
        b.status = 'repeat';
        b.repeatOf = pos;
        b.repeatWhy = pos ? 'dmtDismount' : 'dmtFirst';
        if (!sameName) b.twoNames = true;
        warnings.push(`Pass 2 repeats the ${pos ? 'dismount' : 'first skill'} of pass 1 in the same position, so it gets no difficulty.`);
      }
    }
  }
  // Tumbling: fulls (back or front full, FIG 42 / .42) earn difficulty at most 3 times per pass.
  const extraFulls = [];
  if (event === 'tu') {
    ps.forEach((p, i) => {
      const fulls = p.filter((s) => s.status === 'counting' && (/^(back |front )?full( twist)?$/i.test(s.name) || /^\.?42$/.test(s.notation)));
      for (const s of fulls.slice(3)) Object.assign(s, { status: 'repeat', repeatOf: fulls[0].idx, repeatWhy: 'fulls' });
      if (fulls.length > 3) extraFulls.push(i);
    });
  }
  const sums = ps.map((p) => round1(p.filter((s) => s.status === 'counting').reduce((t, s) => t + s.dd, 0)));
  const all = ps.flat().filter((s) => s.status === 'counting');
  const n = ps.map((p) => p.filter((s) => s.status !== 'blank').length);
  const label = (i) => `Pass ${i + 1}`;

  if (event === 'dmt') {
    for (const [i, c] of n.entries()) if (c && c !== 2) warnings.push(`${label(i)}: a double mini pass is 2 skills (a mounter or spotter, then a dismount).`);
    if (level === 'nf') {
      const mid = all.filter((s) => s.dd > 0.5);
      for (const s of all) if (s.dd > 0.7) s.flag = 'over';
      if (all.some((s) => s.dd > 0.7)) warnings.push('New Flyers: skills may be at most 0.7 DD.');
      if (mid.length > 1) warnings.push('New Flyers: only one skill valued at 0.6 or 0.7.');
      ps.forEach((p, i) => { if (p.filter((s) => s.status !== 'blank' && isSalto(s)).length > 1) warnings.push(`${label(i)}: New Flyers may do at most one salto per pass.`); });
    }
    if (level === 'if') {
      for (const s of all) if (s.dd > 1.2) s.flag = 'over';
      if (all.some((s) => s.dd > 1.2)) warnings.push('Intermediate Flyers: skills may be at most 1.2 DD.');
      if (all.length === 4 && all.filter((s) => s.dd >= 0.5).length < 2) warnings.push('Intermediate Flyers: at least 2 of the 4 skills must be 0.5 DD or higher.');
      sums.forEach((d, i) => { if (d > 1.6) warnings.push(`${label(i)}: Intermediate Flyers passes may not exceed 1.6 DD (${d.toFixed(1)}).`); });
    }
    if (level === 'hf') sums.forEach((d, i) => { if (n[i] && d < 1.4) warnings.push(`${label(i)}: High Flyers passes need at least 1.4 DD (${d.toFixed(1)}).`); });
  }

  if (event === 'tu') {
    const sizes = PASS_SIZES.tu[level] || [];
    n.forEach((c, i) => {
      if (!sizes[i]) return;
      const [lo, hi] = sizes[i];
      if (c && (c < lo || c > hi)) warnings.push(`${label(i)}: ${lo === hi ? `${lo}` : `${lo}–${hi}`} skills at this level (${c} listed).`);
    });
    if (level === 'nf') {
      for (const s of all) if (s.dd > 0.2) s.flag = 'over';
      if (all.some((s) => s.dd > 0.2)) warnings.push('New Flyers: skills may be at most 0.2 DD.');
      sums.forEach((d, i) => { if (d > 1.3) warnings.push(`${label(i)}: New Flyers passes may not exceed 1.3 DD (${d.toFixed(1)}).`); });
    }
    if (level === 'if') {
      for (const s of all) if (s.dd > 1.0 || (s.dd < 0.2 && !/rebound/i.test(s.name))) s.flag = 'over';
      if (all.some((s) => s.dd > 1.0)) warnings.push('Intermediate Flyers: skills may be at most 1.0 DD.');
      if (all.some((s) => s.dd < 0.2 && !/rebound/i.test(s.name))) warnings.push('Intermediate Flyers: skills must be 0.2 DD or higher (a rebound, 0.1, is allowed).');
      if (sums[0] > 2.6) warnings.push(`Pass 1: Intermediate Flyers may not exceed 2.6 DD (${sums[0].toFixed(1)}).`);
      if (sums[1] > 2.9) warnings.push(`Pass 2: Intermediate Flyers may not exceed 2.9 DD (${sums[1].toFixed(1)}).`);
      // Pass 2: any handsprings or whips, but only 1 non-whip salto, as the dismount.
      const filled2 = ps[1].filter((s) => s.status !== 'blank');
      const saltos2 = filled2.filter(isTumblingSalto);
      const bad2 = saltos2.filter((s, k) => k > 0 || s !== filled2[filled2.length - 1]);
      for (const s of bad2) s.flag = 'over';
      if (bad2.length) warnings.push('Pass 2: Intermediate Flyers may do only 1 salto (whips aside), as the dismount.');
    }
    if (level === 'hf') sums.forEach((d, i) => { if (n[i] && d < 2.0) warnings.push(`${label(i)}: High Flyers passes need at least 2.0 DD (${d.toFixed(1)}).`); });
    for (const i of extraFulls) warnings.push(`${label(i)}: fulls earn difficulty at most 3 times per pass; the 4th and later get none.`);
  }

  const total = round1(sums[0] + sums[1]);
  const any = n[0] + n[1] > 0;
  return { passes: ps, sums, total, warnings, sv: any ? total : null, totals: [['Pass 1 DD', sums[0]], ['Pass 2 DD', sums[1]], ['Total DD', total]] };
}
