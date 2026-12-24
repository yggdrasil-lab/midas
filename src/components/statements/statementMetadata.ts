import { formatAccountTypeLabel, isRevolvingCreditAccount } from '../../taxonomy';
import { Account, AccountType, InstitutionInfo, StatementParseResult } from '../../types';

export interface ResolvedStatementAccountMetadata {
  detected: string;
  tier: Account['tier'];
  accountType: AccountType;
  currency: string;
  accountName: string;
  closingBalanceInput: string;
}

function getFirstSignificantToken(value: string): string {
  const tokens = value
    .split(/[^a-zA-Z0-9]+/)
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  return tokens.find((t) => t.length >= 2) ?? tokens[0] ?? '';
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Formats a default account display name without double-prefixing the detected
 * institution when the parsed account name already contains it.
 */
export function formatStatementAccountName(
  detected: string,
  parsedName: string | undefined,
  accountType: string
): string {
  const trimmedDetected = detected.trim();
  const trimmedParsed = (parsedName ?? '').trim();

  if (!trimmedParsed) {
    return trimmedDetected
      ? `${trimmedDetected} ${formatAccountTypeLabel(accountType)}`
      : 'Bank Checking';
  }

  if (!trimmedDetected) return trimmedParsed;

  const firstToken = getFirstSignificantToken(trimmedDetected);
  if (firstToken && new RegExp(`\\b${escapeRegExp(firstToken)}\\b`, 'i').test(trimmedParsed)) {
    return trimmedParsed;
  }

  return `${trimmedDetected} ${trimmedParsed}`;
}

/**
 * Resolves initial account creation metadata from a parsed statement result,
 * preferring statement-level account_type over institution defaults.
 */
export function resolveParsedAccountMetadata(
  res: StatementParseResult,
  institutionsList: InstitutionInfo[]
): ResolvedStatementAccountMetadata {
  const detected = res.institution && res.institution !== 'Unknown' ? res.institution : '';
  const match = detected
    ? institutionsList.find((i) => i.name.toLowerCase() === detected.toLowerCase())
    : undefined;
  const parsedType =
    res.account_type && String(res.account_type).trim() ? res.account_type : undefined;
  const accountType: AccountType = parsedType ?? match?.default_type ?? 'checking';
  const tier: Account['tier'] = isRevolvingCreditAccount(accountType)
    ? 'cash'
    : match
      ? match.default_tier
      : 'cash';
  const currency = res.currency?.trim().toUpperCase() || match?.currency || 'NZD';
  const accountName = formatStatementAccountName(detected, res.account_name, accountType);
  const closingBalanceInput =
    res.closing_balance !== null && res.closing_balance !== undefined
      ? String(res.closing_balance)
      : '';

  return {
    detected,
    tier,
    accountType,
    currency,
    accountName,
    closingBalanceInput,
  };
}

/**
 * Converts a backend statement account match reason into a concise UI label.
 */
export function formatMatchReason(reason?: string | null): string {
  const normalized = (reason ?? '').trim().toLowerCase();
  if (!normalized || normalized === 'matched') return 'auto-matched';
  if (normalized.includes('last4') || normalized.includes('digit') || normalized.includes('number')) {
    return 'matched by card/account digits';
  }
  if (normalized.includes('name')) return 'matched by account name';
  if (normalized.includes('type')) return 'matched by institution & type';
  if (normalized.includes('currency')) return 'matched by institution & currency';
  return normalized.replace(/_/g, ' ');
}

/**
 * Formats added and skipped transaction counts from a committed statement response.
 */
export function formatCommitCounts(commitResult?: StatementParseResult | null): string | null {
  if (
    commitResult?.transactions_created === undefined &&
    commitResult?.transactions_skipped === undefined
  ) {
    return null;
  }
  const added = commitResult.transactions_created ?? 0;
  const skipped = commitResult.transactions_skipped ?? 0;
  return `${added} added, ${skipped} ${skipped === 1 ? 'duplicate' : 'duplicates'} skipped`;
}
