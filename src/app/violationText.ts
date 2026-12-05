/** The explanation of a finding in the language in use. */
import { messageEn, messageIt } from '../rules';
import { language } from './strings.it';

export const violationMessage = language === 'en' ? messageEn : messageIt;
