import { describe, expect, it } from 'vitest';
import { InstitutionInfo, StatementParseResult } from '../../types';
import {
  formatCommitCounts,
  formatMatchReason,
  formatStatementAccountName,
  resolveParsedAccountMetadata,
} from './statementMetadata';

const INSTITUTIONS: InstitutionInfo[] = [
  { name: 'DBS Bank', default_tier: 'cash', default_type: 'savings', currency: 'SGD' },
  { name: 'ASB', default_tier: 'cash', default_type: 'checking', currency: 'NZD' },
  { name: 'Sharesies', default_tier: 'growth', default_type: 'brokerage', currency: 'NZD' },
];

function makeResult(overrides: Partial<StatementParseResult> = {}): StatementParseResult {
  return {
    institution: 'DBS Bank',
    currency: 'sgd',
    transaction_count: 5,
    transactions: [],
    ...overrides,
  };
}

describe('statementMetadata helper', () => {
  it('preserves credit_card account_type and cash tier over DBS savings default', () => {
    const resolved = resolveParsedAccountMetadata(
      makeResult({
        account_type: 'credit_card',
        account_name: 'DBS Visa Platinum',
        closing_balance: -1245.75,
      }),
      INSTITUTIONS
    );

    expect(resolved.accountType).toBe('credit_card');
    expect(resolved.tier).toBe('cash');
    expect(resolved.currency).toBe('SGD');
    expect(resolved.accountName).toBe('DBS Visa Platinum');
    expect(resolved.closingBalanceInput).toBe('-1245.75');
  });

  it('preserves credit_line account_type and cash tier over institution default', () => {
    const resolved = resolveParsedAccountMetadata(
      makeResult({
        account_type: 'credit_line',
        account_name: 'DBS Cashline',
      }),
      INSTITUTIONS
    );

    expect(resolved.accountType).toBe('credit_line');
    expect(resolved.tier).toBe('cash');
    expect(resolved.accountName).toBe('DBS Cashline');
  });

  it('avoids double-prefixing institution tokens regardless of casing or position', () => {
    expect(formatStatementAccountName('DBS Bank', 'DBS Cashline', 'credit_line')).toBe(
      'DBS Cashline'
    );
    expect(
      formatStatementAccountName(
        'DBS Bank',
        'Live Fresh Dbs Visa Paywave Platinum Card',
        'credit_card'
      )
    ).toBe('Live Fresh Dbs Visa Paywave Platinum Card');
    expect(formatStatementAccountName('ASB', 'Everyday', 'checking')).toBe('ASB Everyday');
    expect(formatStatementAccountName('DBS Bank', undefined, 'credit_card')).toBe(
      'DBS Bank Credit Card'
    );
    expect(formatStatementAccountName('', undefined, 'checking')).toBe('Bank Checking');
  });

  it('falls back to institution defaults when account_type is omitted', () => {
    const dbs = resolveParsedAccountMetadata(makeResult({ account_name: 'Multiplier' }), INSTITUTIONS);
    expect(dbs.accountType).toBe('savings');
    expect(dbs.tier).toBe('cash');
    expect(dbs.accountName).toBe('DBS Bank Multiplier');

    const sharesies = resolveParsedAccountMetadata(
      makeResult({ institution: 'Sharesies', currency: '' }),
      INSTITUTIONS
    );
    expect(sharesies.accountType).toBe('brokerage');
    expect(sharesies.tier).toBe('growth');
    expect(sharesies.currency).toBe('NZD');
  });

  it('formats match reasons and commit counts cleanly', () => {
    expect(formatMatchReason('account_number_last4')).toBe('matched by card/account digits');
    expect(formatMatchReason('exact_name')).toBe('matched by account name');
    expect(formatMatchReason('institution_and_type')).toBe('matched by institution & type');
    expect(formatMatchReason('institution_and_currency')).toBe('matched by institution & currency');
    expect(formatMatchReason(null)).toBe('auto-matched');

    expect(formatCommitCounts(null)).toBeNull();
    expect(
      formatCommitCounts(makeResult({ transactions_created: 27, transactions_skipped: 0 }))
    ).toBe('27 added, 0 duplicates skipped');
    expect(
      formatCommitCounts(makeResult({ transactions_created: 4, transactions_skipped: 1 }))
    ).toBe('4 added, 1 duplicate skipped');
  });
});
