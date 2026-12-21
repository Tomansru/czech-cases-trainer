/** Reference pages (SPEC §12, §4): overview, pattern, case and consonants pages. All of them are prerendered. */
import type { Page } from '../../app/routes';
import { PatternPage } from '../reference/PatternPage';
import { ReferenceIndex } from '../reference/ReferenceIndex';
import { CasePage } from '../reference/CasePage';
import { ConsonantsPage } from '../reference/ConsonantsPage';

type ReferencePage = Extract<Page, { kind: 'reference' | 'pattern' | 'case' | 'consonants' }>;

export default function ReferenceScreen({ page }: { page: ReferencePage }) {
  switch (page.kind) {
    case 'reference':
      return <ReferenceIndex />;
    case 'pattern':
      return <PatternPage vzor={page.vzor} />;
    case 'case':
      return <CasePage c={page.case} />;
    case 'consonants':
      return <ConsonantsPage />;
  }
}
