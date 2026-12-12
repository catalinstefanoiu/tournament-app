// What visitors see before the tournament data is there: loading, no tournament yet, or no
// connection. After the first visit the data comes from the phone's cache, so this is rare.

import type { Status } from '../data/store';
import { DEFAULT_KITS } from '../domain/kits';
import { Field } from '../ui/Field';
import { RisingTitle } from '../ui/bits';
import { Disc } from '../ui/Disc';
import { OrgFooter } from '../ui/OrgFooter';

export function Waiting({ status }: { status: Status }) {
  if (status === 'error')
    return (
      <Field tone="paper">
        <RisingTitle lines={['Nu ne-am', 'putut conecta']} />
        <p className="lead">Verifică internetul și încearcă din nou.</p>
        <button type="button" className="btn ink big" onClick={() => location.reload()}>
          Reîncearcă
        </button>
      </Field>
    );

  if (status === 'missing')
    return (
      <Field tone="red">
        <RisingTitle lines={[{ text: 'Turneu caritabil de', className: 't-sm' }, { text: 'Fotbal', className: 't-xl' }, { text: 'în sală', className: 't-lg' }]} />
        <p className="lead on-color">Turneul se pregătește. Revino curând: aici apar echipele, meciurile și scorurile live.</p>
        <OrgFooter />
      </Field>
    );

  return (
    <Field tone="red">
      <div className="wait" role="status">
        <span className="wait-disc">
          <Disc kit={DEFAULT_KITS[0]} size={88} />
        </span>
        <p>Se încarcă…</p>
      </div>
    </Field>
  );
}
