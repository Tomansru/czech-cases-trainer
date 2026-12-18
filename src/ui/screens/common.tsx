import type { Gender } from '../../domain/types';
import s from './common.module.css';

export const GENDER_BADGE: Record<Gender, string> = { ma: s.badgeMa, mi: s.badgeMi, f: s.badgeF, n: s.badgeN };
export const GENDER_DOT: Record<Gender, string> = { ma: s.gdotMa, mi: s.gdotMi, f: s.gdotF, n: s.gdotN };
export const GENDER_CODE: Record<Gender, string> = { ma: 'Ma', mi: 'Mi', f: 'F', n: 'N' };
export const GENDER_RU: Record<Gender, string> = { ma: 'муж. одуш.', mi: 'муж. неодуш.', f: 'жен.', n: 'сред.' };
export const GENDER_VAR: Record<Gender, string> = { ma: 'var(--g-ma)', mi: 'var(--g-mi)', f: 'var(--g-f)', n: 'var(--g-n)' };

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

export function GenderBadge({ gender }: { gender: Gender }) {
  return (
    <span className={cx(s.badge, GENDER_BADGE[gender])}>
      <span className={cx(s.gdot, GENDER_DOT[gender])} aria-hidden="true" />
      <b>{GENDER_CODE[gender]}</b> · {GENDER_RU[gender]}
    </span>
  );
}
