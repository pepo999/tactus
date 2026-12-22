/** The explanation of a finding in the language in use. */
import { messageEn, messageIt, type Violation } from '../rules';
import { halvedNames } from '../rules/canon/triple';
import { language } from './strings.it';

const message = language === 'en' ? messageEn : messageIt;

/** The explanation of a finding (a canon in three names its own note values). */
export const violationMessage = (v: Violation): string => (v.params.triple ? halvedNames(message(v), language) : message(v));
