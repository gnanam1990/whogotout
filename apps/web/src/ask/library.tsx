import './privateRenderer';
import { createLibrary, defineComponent, useTriggerAction } from '@openuidev/react-lang';
import { createContext, useContext } from 'react';
import type { ReplayReport, ReplaySnapshot, StateCounts } from '@whogotout/core';
import {
  ASK_ACTIONS,
  ASK_NOTES,
  ASK_TITLES,
  DESCRIPTIONS,
  answerProps,
  entryGroupCompareProps,
  headlineProps,
  noteProps,
  priceContextProps,
  stateChipProps,
  walletDotsProps,
  walletReceiptProps,
  walletRowsProps,
  type AskFacts
} from '@whogotout/core/ask';
import { ExitTally } from '../components/ExitTally';
import { IconAlert, IconCheck, IconInfo } from '../components/Icons';
import { PriceChart } from '../components/PriceChart';
import { StateBadge } from '../components/StateBadge';
import { WalletEvidence } from '../components/WalletEvidence';
import { WalletGrid } from '../components/WalletGrid';
import { WalletTable } from '../components/WalletTable';
import { stateLabels } from '../lib/format';

/*
 * The React side of the "Ask WhoGotOut" library. Props are the same zod schemas as the
 * renderer-free spec; every figure is read from the host facts, never from the program.
 * Components reuse the report screen's own chart, grid, table and evidence panel.
 */

export interface AskHost {
  facts: AskFacts;
  report: ReplayReport;
  /** The replay snapshot at the answer's checkpoint, from the same accounting code. */
  snapshot: ReplaySnapshot;
  /** Host navigation: select a wallet in the report's evidence panel. */
  onSelectWallet: (walletId: string) => void;
}

export const AskHostContext = createContext<AskHost | null>(null);

const SCOPE = 'ask';

type TriggerPlan = Parameters<ReturnType<typeof useTriggerAction>>[2];

/** The validated action prop, typed for useTriggerAction (zod infers a wider optional shape). */
const asPlan = (value: unknown): TriggerPlan => value as TriggerPlan;

/** Reads the single reference an action carries, for a button label. */
function actionParam(plan: unknown, key: string): string | null {
  const step = (plan as { steps?: { type?: string; params?: Record<string, unknown> }[] } | undefined)?.steps?.[0];
  const value = step?.type === 'custom_action' ? step.params?.[key] : undefined;
  return typeof value === 'string' ? value : null;
}

function phraseOf<T>(table: Readonly<Record<string, T>>, key: unknown): T | undefined {
  return typeof key === 'string' && Object.hasOwn(table, key) ? table[key] : undefined;
}

const Answer = defineComponent({
  name: 'Answer',
  description: DESCRIPTIONS.Answer,
  props: answerProps,
  component: function AnswerView({ props, renderNode }) {
    // While a replay streams, a key can be half written: show nothing until it is a known key.
    const title = phraseOf(ASK_TITLES, props.title);
    return (
      <section className="ask-answer" aria-label={title || 'Answer'}>
        {title ? <h3 className="ask-answer-title">{title}</h3> : null}
        <div className="ask-blocks">{renderNode(props.blocks)}</div>
      </section>
    );
  }
});

const Note = defineComponent({
  name: 'Note',
  description: DESCRIPTIONS.Note,
  props: noteProps,
  component: function NoteView({ props }) {
    // The model only picks the key; the sentence and its tone are fixed in code.
    const note = phraseOf(ASK_NOTES, props.key);
    if (!note) return null;
    const tone = note.tone === 'warn' ? 'warning' : note.tone === 'ok' ? 'positive' : 'info';
    const Icon = note.tone === 'warn' ? IconAlert : note.tone === 'ok' ? IconCheck : IconInfo;
    return (
      <div className={`notice ask-note tone-${tone}`}>
        <Icon size={18} />
        <p>{note.text}</p>
      </div>
    );
  }
});

const Headline = defineComponent({
  name: 'Headline',
  description: DESCRIPTIONS.Headline,
  props: headlineProps,
  component: function HeadlineView({ props }) {
    const host = useContext(AskHostContext);
    const trigger = useTriggerAction();
    if (!host) return null;
    const summary = host.facts.summary;
    const counts = Object.fromEntries(host.facts.states.map((entry) => [entry.state, entry.count])) as Partial<StateCounts>;
    return (
      <div className="ask-block ask-headline" data-testid="ask-headline">
        <p className="ask-big">
          <strong>{summary.recoveredCount}</strong> of {summary.sampleSize} observed wallets recovered their full cost by {summary.atLabel}.
        </p>
        <ExitTally counts={counts} total={summary.sampleSize} legend={false} label={`Outcomes at ${summary.atLabel}`} />
        <ul className="ask-facts">
          <li><strong>{summary.unresolvedCount}</strong> unresolved, still counted in the total</li>
          <li><strong>{summary.closedProfitCount}</strong> closed above cost</li>
          <li><strong>{summary.hundredXCount}</strong> returned 100× their cost</li>
          {summary.pendingCount > 0 ? <li><strong>{summary.pendingCount}</strong> had not bought yet</li> : null}
        </ul>
        {props.onCheckpoint && host.facts.checkpointTarget ? (
          <div className="ask-actions">
            <button type="button" className="secondary-action small" onClick={() => trigger('OpenCheckpoint', undefined, asPlan(props.onCheckpoint))}>
              Open the 7-day report
            </button>
          </div>
        ) : null}
      </div>
    );
  }
});

const PriceContext = defineComponent({
  name: 'PriceContext',
  description: DESCRIPTIONS.PriceContext,
  props: priceContextProps,
  component: function PriceContextView() {
    const host = useContext(AskHostContext);
    if (!host) return null;
    return (
      <div className="ask-block">
        <PriceChart report={host.report} currentTime={host.facts.atSeconds} scope={SCOPE} />
      </div>
    );
  }
});

const WalletDots = defineComponent({
  name: 'WalletDots',
  description: DESCRIPTIONS.WalletDots,
  props: walletDotsProps,
  component: function WalletDotsView({ props }) {
    const host = useContext(AskHostContext);
    if (!host) return null;
    const focus = props.focus ?? null;
    const count = focus ? (host.facts.states.find((entry) => entry.state === focus)?.count ?? 0) : null;
    return (
      <div className="ask-block ask-dots" data-focus={focus ?? 'all'}>
        {focus ? (
          <p className="ask-caption">
            Highlighted: {stateLabels[focus]} · <strong>{count}</strong> of {host.facts.summary.sampleSize} wallets
          </p>
        ) : null}
        <WalletGrid
          report={host.report}
          snapshot={host.snapshot}
          currentTime={host.facts.atSeconds}
          selectedWalletId=""
          onSelect={host.onSelectWallet}
          scope={SCOPE}
        />
      </div>
    );
  }
});

const WalletRows = defineComponent({
  name: 'WalletRows',
  description: DESCRIPTIONS.WalletRows,
  props: walletRowsProps,
  component: function WalletRowsView({ props }) {
    const host = useContext(AskHostContext);
    const trigger = useTriggerAction();
    if (!host) return null;
    const entry = host.facts.states.find((item) => item.state === props.state);
    const ids = new Set(entry?.walletIds ?? []);
    const rows = { ...host.report, wallets: host.report.wallets.filter((row) => ids.has(row.walletId)) };
    const target = actionParam(props.onOpen, 'walletId');
    return (
      <div className="ask-block">
        <p className="ask-caption">
          <strong>{entry?.count ?? 0}</strong> of {host.facts.summary.sampleSize} wallets are “{stateLabels[props.state]}”.{' '}
          {host.facts.summary.unresolvedCount} unresolved wallets stay in the total.
        </p>
        <WalletTable
          report={rows}
          snapshot={host.snapshot}
          currentTime={host.facts.atSeconds}
          selectedWalletId=""
          onSelect={host.onSelectWallet}
          scope={SCOPE}
        />
        {props.onOpen && target ? (
          <div className="ask-actions">
            <button type="button" className="secondary-action small" onClick={() => trigger('OpenWallet', undefined, asPlan(props.onOpen))}>
              Open {target} in the evidence panel
            </button>
          </div>
        ) : null}
      </div>
    );
  }
});

const WalletReceipt = defineComponent({
  name: 'WalletReceipt',
  description: DESCRIPTIONS.WalletReceipt,
  props: walletReceiptProps,
  component: function WalletReceiptView({ props }) {
    const host = useContext(AskHostContext);
    const trigger = useTriggerAction();
    if (!host || host.facts.wallet?.walletId !== props.walletId) return null;
    return (
      <div className="ask-block">
        <WalletEvidence report={host.report} snapshot={host.snapshot} walletId={props.walletId} currentTime={host.facts.atSeconds} scope={SCOPE} />
        {props.onOpen ? (
          <div className="ask-actions">
            <button type="button" className="secondary-action small" onClick={() => trigger('OpenWallet', undefined, asPlan(props.onOpen))}>
              Show {props.walletId} on the replay
            </button>
          </div>
        ) : null}
      </div>
    );
  }
});

const StateChip = defineComponent({
  name: 'StateChip',
  description: DESCRIPTIONS.StateChip,
  props: stateChipProps,
  component: function StateChipView({ props }) {
    const host = useContext(AskHostContext);
    if (!host) return null;
    const summary = host.facts.summary;
    const count = host.facts.states.find((entry) => entry.state === props.state)?.count ?? 0;
    return (
      <div className="ask-block ask-chip" data-testid={`ask-chip-${props.state}`}>
        <StateBadge state={props.state} />
        <span>
          <strong>{count}</strong> of {summary.sampleSize} wallets at {summary.atLabel}
          {props.state === 'unresolved' ? ' · still counted in the total' : ` · ${summary.unresolvedCount} unresolved stay in the total`}
        </span>
      </div>
    );
  }
});

const EntryGroupCompare = defineComponent({
  name: 'EntryGroupCompare',
  description: DESCRIPTIONS.EntryGroupCompare,
  props: entryGroupCompareProps,
  component: function EntryGroupCompareView({ props }) {
    const host = useContext(AskHostContext);
    if (!host) return null;
    const groups = props.groupKeys
      .map((key) => host.facts.groups.find((group) => group.key === key))
      .filter((group) => group !== undefined);
    return (
      <div className="ask-block" data-testid="ask-entry-groups">
        <div className="table-scroll compact" tabIndex={0} aria-label="Entry group comparison">
          <table>
            <caption className="ask-caption">Outcomes by how soon each wallet first bought, at {host.facts.summary.atLabel}</caption>
            <thead>
              <tr>
                <th scope="col">First buy</th>
                <th scope="col" className="num">Wallets</th>
                <th scope="col" className="num">Recovered cost</th>
                <th scope="col" className="num">Closed above cost</th>
                <th scope="col" className="num">Still below cost</th>
                <th scope="col" className="num">Unresolved</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((group) => (
                <tr key={group.key}>
                  <th scope="row">{group.label}</th>
                  <td className="num">{group.entered}</td>
                  <td className="num">{group.recovered} of {group.entered}</td>
                  <td className="num">{group.closedProfit}</td>
                  <td className="num">{group.stuck}</td>
                  <td className="num">{group.unresolved}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }
});

export const askLibrary = createLibrary({
  root: 'Answer',
  components: [Answer, Headline, PriceContext, WalletDots, WalletRows, WalletReceipt, StateChip, EntryGroupCompare, Note],
  actions: ASK_ACTIONS
});
