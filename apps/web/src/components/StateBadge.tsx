import type { WalletState } from '@whogotout/core';
import { stateCodes, stateLabels } from '../lib/format';

/** A wallet state as a word plus its two-letter code swatch, never colour alone. */
export function StateBadge({ state }: { state: WalletState | 'pending' }) {
  const label = state === 'pending' ? 'Not entered yet' : stateLabels[state];
  return (
    <span className={`state-badge state-${state}`}>
      <i className={`badge-swatch run-${state}`} aria-hidden="true">{state === 'pending' ? '·' : stateCodes[state]}</i>
      {label}
    </span>
  );
}
