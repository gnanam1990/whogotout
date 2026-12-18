import type { CSSProperties } from 'react';
import type { StateCounts, WalletState } from '@whogotout/core';
import { stateCodes, stateLabels } from '../lib/format';

/*
 * The Exit Tally: WhoGotOut's signature detail. One cell per observed wallet, grouped by state,
 * with the cost line drawn between wallets that recovered their outlay and those that did not.
 * Every count comes from the accounting code; the strip only draws them.
 */

const RECOVERED_STATES: readonly WalletState[] = ['closed_profit', 'closed_even', 'open_recovered'];
const NOT_RECOVERED_STATES: readonly WalletState[] = ['closed_loss', 'open_outstanding', 'unresolved'];
const ORDER: readonly WalletState[] = [...RECOVERED_STATES, ...NOT_RECOVERED_STATES];
/** The sample is the first 100 buyers; the cap only guards the DOM against a malformed report. */
const MAX_CELLS = 500;

interface ExitTallyProps {
  counts: Partial<StateCounts>;
  /** The denominator: every wallet in the sample, entered or not. */
  total: number;
  /** Shows the per-state legend with counts under the strip. */
  legend?: boolean;
  /** Hero placement draws the strip on the dark hero block. */
  tone?: 'hero' | 'plain';
  label?: string;
}

export function ExitTally({ counts: given, total, legend = true, tone = 'plain', label }: ExitTallyProps) {
  // A state missing from the facts counts as zero, never as NaN.
  const counts = Object.fromEntries(ORDER.map((state) => [state, given[state] ?? 0])) as StateCounts;
  const classified = ORDER.reduce((sum, state) => sum + counts[state], 0);
  const pending = Math.max(0, total - classified);
  const recovered = RECOVERED_STATES.reduce((sum, state) => sum + counts[state], 0);
  const summary = ORDER.map((state) => `${counts[state]} ${stateLabels[state].toLowerCase()}`).join(', ');
  const description = `${label ?? 'Exit tally'}: ${recovered} of ${total} wallets recovered their cost. ${summary}${pending > 0 ? `, ${pending} not entered yet` : ''}.`;

  // One cell per wallet, in state order; the last recovered cell carries the cost line.
  const cells: Array<WalletState | 'pending'> = [
    ...ORDER.flatMap((state) => Array.from({ length: counts[state] }, () => state)),
    ...Array.from({ length: pending }, () => 'pending' as const)
  ].slice(0, MAX_CELLS);
  const columns = Math.min(cells.length, 100);

  return (
    <figure className={`exit-tally tone-${tone}`} data-testid="exit-tally">
      <div
        className="tally-strip"
        role="img"
        aria-label={description}
        style={{ '--cols': columns, '--cols-narrow': Math.ceil(columns / 2) } as CSSProperties}
      >
        {cells.map((state, index) => (
          <span key={index} className={`tally-cell run-${state}${index === recovered - 1 && recovered < total ? ' cost-edge' : ''}`} />
        ))}
      </div>
      {legend ? (
        <figcaption className="tally-legend">
          <ul aria-label="Wallets by state">
            {ORDER.map((state) => (
              <li key={state}>
                <i className={`legend-swatch run-${state}`} aria-hidden="true">{stateCodes[state]}</i>
                <span className="legend-name">{stateLabels[state]}</span>
                <strong>{counts[state]}</strong>
              </li>
            ))}
            {pending > 0 ? (
              <li>
                <i className="legend-swatch run-pending" aria-hidden="true">·</i>
                <span className="legend-name">Not entered yet</span>
                <strong>{pending}</strong>
              </li>
            ) : null}
            {recovered > 0 && recovered < total ? (
              <li className="legend-cost">
                <i className="legend-cost-mark" aria-hidden="true" />
                <span className="legend-name">Cost line: cells before it recovered their outlay</span>
              </li>
            ) : null}
          </ul>
        </figcaption>
      ) : null}
    </figure>
  );
}

/** A neutral 100-cell strip for the start screen: shape only, no counts. */
export function TallyPlaceholder({ cells = 100 }: { cells?: number }) {
  return (
    <div className="tally-cells" aria-hidden="true">
      {Array.from({ length: cells }, (_, index) => (
        <span key={index} />
      ))}
    </div>
  );
}
