/**
 * All UI strings (SPEC §14.6), split by section. Domain explanation texts (rules, cheat sheets, feedback
 * explanations) live next to the logic in src/domain.
 */
import { common } from './common';
import { learn } from './learn';
import { session } from './session';
import { tasks } from './tasks';
import { reference } from './reference';
import { stats } from './stats';
import { settings } from './settings';
import { seo } from './seo';

export const ru = { ...common, ...learn, ...session, tasks, reference, stats, settings, seo };
