import type { WalletState } from '@whogotout/core';
import { stateLabels } from '../lib/format';

export function StateBadge({ state }: { state: WalletState | 'pending' }) {
  const label = state === 'pending' ? 'Not entered yet' : stateLabels[state];
  return <span className={`state-badge state-${state}`}>{label}</span>;
}
