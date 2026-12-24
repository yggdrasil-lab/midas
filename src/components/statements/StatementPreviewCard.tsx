import React from 'react';
import { CheckCircle2, Link2 } from 'lucide-react';
import { Button, StatCard, StatusBadge } from '@yggdrasil-lab/ui';
import { Account, InstitutionInfo, StatementParseResult } from '../../types';
import { formatMoney } from '../../utils/format';
import { StatementConfigForm } from './StatementConfigForm';
import { formatCommitCounts, formatMatchReason } from './statementMetadata';

interface StatementPreviewCardProps {
  fileName?: string;
  parseResult: StatementParseResult;
  selectedAccountId?: number;
  autoMatchedReason?: string | null;
  commitResult?: StatementParseResult | null;
  institution: string;
  accountName: string;
  accountType: string;
  currency: string;
  tier: Account['tier'];
  closingBalanceInput: string;
  loading: boolean;
  committed: boolean;
  institutionsList: InstitutionInfo[];
  accounts: Account[];
  onInstitutionChange: (val: string) => void;
  onAccountNameChange: (val: string) => void;
  onAccountTypeChange: (val: string) => void;
  onCurrencyChange: (val: string) => void;
  onTierChange: (tier: Account['tier']) => void;
  onClosingBalanceChange: (val: string) => void;
  onConfirmAndSync: () => void;
  onCreateNewInstead?: () => void;
  onReset: () => void;
}

function resolveTargetAccountName(
  selectedAccountId: number | undefined,
  accounts: Account[],
  parseResult: StatementParseResult
): string | undefined {
  if (selectedAccountId === undefined) return undefined;
  return (
    accounts.find((a) => a.id === selectedAccountId)?.name ||
    parseResult.matched_account_name ||
    `Account #${selectedAccountId}`
  );
}

const LinkedAccountBanner: React.FC<{
  targetAccountName: string;
  autoMatchedReason?: string | null;
  onCreateNewInstead?: () => void;
}> = ({ targetAccountName, autoMatchedReason, onCreateNewInstead }) => (
  <div
    className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
    data-testid="statement-auto-link-banner"
  >
    <div className="space-y-1 min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <Link2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        <span className="text-xs font-semibold text-emerald-300 break-words">
          {targetAccountName}
        </span>
        <StatusBadge
          variant="success"
          size="xs"
          showDot={false}
          label={autoMatchedReason ? 'Auto-matched' : 'Manual link'}
        />
      </div>
      <p className="text-[11px] text-slate-300">
        {autoMatchedReason
          ? `Existing account ${formatMatchReason(autoMatchedReason)}.`
          : 'Manually linked to this existing account.'}
      </p>
    </div>
    {onCreateNewInstead && (
      <Button
        variant="ghost"
        size="sm"
        className="min-h-[44px] w-full sm:w-auto shrink-0 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/10"
        onClick={onCreateNewInstead}
        data-testid="statement-create-new-btn"
      >
        Create new instead
      </Button>
    )}
  </div>
);

const CommitFeedbackBanner: React.FC<{
  commitResult?: StatementParseResult | null;
  fallbackAccountName: string;
}> = ({ commitResult, fallbackAccountName }) => {
  const displayName = commitResult?.committed_account_name || fallbackAccountName || 'Portfolio Account';
  const isCreated = commitResult?.account_created === true;
  const countsText = formatCommitCounts(commitResult);

  return (
    <div
      className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3.5 space-y-2"
      data-testid="statement-commit-feedback"
    >
      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-emerald-400">
        <CheckCircle2 className="w-4 h-4 shrink-0" />
        <span>Statement Synchronized &amp; Anchored!</span>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-200">
        <span className="font-semibold break-words">{displayName}</span>
        <StatusBadge
          variant={isCreated ? 'info' : 'success'}
          size="xs"
          showDot={false}
          label={isCreated ? 'Created new account' : 'Linked to existing account'}
        />
      </div>
      {(countsText || commitResult?.snapshot_upserted === true) && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-300">
          {countsText && <span>{countsText}</span>}
          {commitResult?.snapshot_upserted === true && (
            <span className="text-emerald-300 font-medium">Closing balance anchored</span>
          )}
        </div>
      )}
    </div>
  );
};

const StatementTransactionPreview: React.FC<{
  transactions: StatementParseResult['transactions'];
  currency: string;
}> = ({ transactions, currency }) => {
  if (transactions.length === 0) return null;
  return (
    <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
      {transactions.slice(0, 5).map((tx, idx) => (
        <div
          key={idx}
          className="flex justify-between items-center gap-2 text-xs py-1 px-2 rounded bg-card/50"
        >
          <span className="text-slate-300 truncate min-w-0">{tx.merchant}</span>
          <span className={`shrink-0 ${tx.amount < 0 ? 'text-slate-300' : 'text-emerald-400'}`}>
            {formatMoney(tx.amount, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}{' '}
            {tx.currency || currency}
          </span>
        </div>
      ))}
      {transactions.length > 5 && (
        <div className="text-center text-[10px] text-slate-500 pt-1">
          +{transactions.length - 5} more transactions
        </div>
      )}
    </div>
  );
};

function formatClosingDisplay(
  closingBalanceInput: string,
  parsedBalance: number | undefined,
  currency: string
): string {
  const moneyOpts = { minimumFractionDigits: 0, maximumFractionDigits: 2 };
  if (closingBalanceInput.trim() !== '') {
    return `${formatMoney(parseFloat(closingBalanceInput || '0'), moneyOpts)} ${currency}`;
  }
  if (parsedBalance !== null && parsedBalance !== undefined) {
    return `${formatMoney(parsedBalance, moneyOpts)} ${currency}`;
  }
  return 'N/A';
}

const StatementPreviewHeader: React.FC<{
  fileName?: string;
  parseResult: StatementParseResult;
  onReset: () => void;
}> = ({ fileName, parseResult, onReset }) => (
  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border text-xs">
    <span className="text-slate-400 font-medium break-words min-w-0">
      Detected from {fileName} ({parseResult.institution || 'Unknown'}
      {parseResult.account_name ? ` · ${parseResult.account_name}` : ''}
      {parseResult.account_number_masked ? ` · ${parseResult.account_number_masked}` : ''})
    </span>
    <Button variant="ghost" size="xs" className="min-h-[44px] shrink-0" onClick={onReset}>
      Upload Different
    </Button>
  </div>
);

const ClosingBalanceControl: React.FC<{
  parseResult: StatementParseResult;
  closingBalanceInput: string;
  currency: string;
  onClosingBalanceChange: (val: string) => void;
}> = ({ parseResult, closingBalanceInput, currency, onClosingBalanceChange }) => {
  const balanceHint =
    parseResult.closing_balance !== null && parseResult.closing_balance !== undefined
      ? parseResult.closing_balance_is_credit
        ? 'Detected credit balance from statement. Anchors your live balance in Plutus.'
        : 'Detected from statement. Anchors your live balance in Plutus.'
      : 'Enter ending statement balance to anchor in Plutus.';

  return (
    <div className="p-3 bg-card/60 rounded-xl border border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
      <div className="text-xs text-slate-300 min-w-0">
        <span className="font-medium text-slate-200">Account Closing Balance:</span>
        <p className="text-[11px] text-slate-400">{balanceHint}</p>
      </div>
      <div className="flex items-center space-x-1.5 shrink-0">
        <span className="text-xs text-slate-400">$</span>
        <input
          type="number"
          step="0.01"
          placeholder="0.00"
          value={closingBalanceInput}
          onChange={(e) => onClosingBalanceChange(e.target.value)}
          className="w-28 min-h-[40px] px-2 py-1 bg-background border border-border rounded text-xs text-slate-100 font-mono text-right focus:outline-none focus:border-amber-500"
        />
        <span className="text-[10px] text-slate-400 font-mono">{currency}</span>
      </div>
    </div>
  );
};

/**
 * Preview drawer displaying parsed statement metadata, account creation fields,
 * closing balance input, sample transactions, and commit trigger.
 */
export const StatementPreviewCard: React.FC<StatementPreviewCardProps> = (props) => {
  const { parseResult, selectedAccountId, committed, currency, accounts } = props;
  const closingDisplay = formatClosingDisplay(props.closingBalanceInput, parseResult.closing_balance, currency);
  const targetAccountName = resolveTargetAccountName(selectedAccountId, accounts, parseResult);

  return (
    <div className="bg-background rounded-xl p-4 border border-border space-y-3 min-w-0">
      <StatementPreviewHeader fileName={props.fileName} parseResult={parseResult} onReset={props.onReset} />

      {selectedAccountId !== undefined && !committed && targetAccountName && (
        <LinkedAccountBanner
          targetAccountName={targetAccountName}
          autoMatchedReason={props.autoMatchedReason}
          onCreateNewInstead={props.onCreateNewInstead}
        />
      )}

      {selectedAccountId === undefined && !committed && (
        <StatementConfigForm
          detectedInstitution={parseResult.institution} institution={props.institution}
          accountName={props.accountName} accountType={props.accountType} currency={currency} tier={props.tier}
          institutionsList={props.institutionsList} accounts={accounts}
          onInstitutionChange={props.onInstitutionChange} onAccountNameChange={props.onAccountNameChange}
          onAccountTypeChange={props.onAccountTypeChange} onCurrencyChange={props.onCurrencyChange}
          onTierChange={props.onTierChange}
        />
      )}

      <div className="grid grid-cols-2 gap-3">
        <StatCard title="Official Closing Balance" value={closingDisplay} variant="emerald" />
        <StatCard title="Transactions Found" value={`${parseResult.transaction_count} items`} variant="card" />
      </div>

      <ClosingBalanceControl
        parseResult={parseResult}
        closingBalanceInput={props.closingBalanceInput}
        currency={currency}
        onClosingBalanceChange={props.onClosingBalanceChange}
      />

      <StatementTransactionPreview transactions={parseResult.transactions} currency={currency} />

      {!committed ? (
        <Button
          variant="emerald" size="md" fullWidth className="min-h-[44px]"
          loading={props.loading} loadingText="Synchronizing..."
          icon={<CheckCircle2 className="w-3.5 h-3.5" />}
          onClick={props.onConfirmAndSync} data-testid="statement-confirm-btn"
        >
          Confirm &amp; Anchor Balances in Plutus
        </Button>
      ) : (
        <CommitFeedbackBanner commitResult={props.commitResult} fallbackAccountName={targetAccountName || props.accountName} />
      )}
    </div>
  );
};
