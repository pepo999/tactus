/**
 * The theory texts in the language in use (the names end in `_IT` for historical reasons; they hold the English texts when English
 * is chosen). The Italian ones are in `content.italian.ts`, the English ones in `content.en.ts`, with the same shape.
 */
import * as english from './content.en';
import * as italian from './content.italian';
import { language } from '../strings.it';

export type { SpeciesTheory, TheorySection, TheoryLabels } from './content.italian';

const text = language === 'en' ? english : italian;
export const THEORY_LABELS = text.THEORY_LABELS;
export const SCORE_RULES = text.SCORE_RULES;
export const THEORY_IT = text.THEORY_IT;
export const THEORY_MULTI_IT = text.THEORY_MULTI_IT;
export const THEORY_MULTI_SPECIES2_IT = text.THEORY_MULTI_SPECIES2_IT;
export const THEORY_MULTI_SPECIES3_IT = text.THEORY_MULTI_SPECIES3_IT;
export const THEORY_MULTI_SPECIES4_IT = text.THEORY_MULTI_SPECIES4_IT;
export const THEORY_MULTI_SPECIES5_IT = text.THEORY_MULTI_SPECIES5_IT;
export const THEORY_HARMONY_IT = text.THEORY_HARMONY_IT;
export const THEORY_HARMONY_ORNAMENTS_IT = text.THEORY_HARMONY_ORNAMENTS_IT;
export const THEORY_CANON_IT = text.THEORY_CANON_IT;
export const THEORY_MIXED_IT = text.THEORY_MIXED_IT;
export const THEORY_CANON_FAMILIES = text.THEORY_CANON_FAMILIES;
export const THEORY_TONAL_IT = text.THEORY_TONAL_IT;
export const THEORY_TONAL_MULTI_IT = text.THEORY_TONAL_MULTI_IT;
export const THEORY_TONAL_MULTI_SPECIES2_IT = text.THEORY_TONAL_MULTI_SPECIES2_IT;
export const THEORY_TONAL_MULTI_SPECIES3_IT = text.THEORY_TONAL_MULTI_SPECIES3_IT;
export const THEORY_TONAL_MULTI_SPECIES4_IT = text.THEORY_TONAL_MULTI_SPECIES4_IT;
export const THEORY_TONAL_MULTI_SPECIES5_IT = text.THEORY_TONAL_MULTI_SPECIES5_IT;
export const THEORY_MODULATION = text.THEORY_MODULATION;
export const THEORY_MODULATION_CANON = text.THEORY_MODULATION_CANON;
