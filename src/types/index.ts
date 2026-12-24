export type AccountType =
  | 'checking'
  | 'savings'
  | 'brokerage'
  | 'kiwisaver'
  | 'crypto'
  | 'credit_card'
  | 'credit_line'
  | 'private_note';

export interface Account {
  id: number;
  name: string;
  account_type: AccountType;
  tier: 'cash' | 'growth' | 'locked';
  institution: string;
  currency: string;
  expected_annual_return: number;
  is_active: boolean;
  account_number_last4?: string | null;
  credit_limit?: number | null;
  credit_limit_nzd?: number | null;
  credit_owed_native?: number | null;
  credit_owed_nzd?: number | null;
  available_credit_native?: number | null;
  available_credit_nzd?: number | null;
  credit_utilization_pct?: number | null;
  payout_total_native?: number;
  payout_total_nzd?: number;
  payout_count?: number;
  first_payout_date?: string | null;
  last_payout_date?: string | null;
}

export interface AccountUpdatePayload {
  name?: string;
  account_type?: AccountType;
  tier?: 'cash' | 'growth' | 'locked';
  institution?: string;
  expected_annual_return?: number;
  credit_limit?: number | null;
  is_active?: boolean;
}

export interface AssetSnapshot {
  id: number;
  snapshot_date: string;
  account_id: number;
  balance: number;
  currency: string;
  exchange_rate: number;
  balance_nzd: number;
  source: string;
  notes?: string | null;
  created_at?: string;
}

export interface AssetSnapshotCreatePayload {
  snapshot_date: string;
  account_id: number;
  balance: number;
  currency?: string;
  exchange_rate?: number;
  source?: string;
  notes?: string | null;
}

export interface CreditBackstopSummary {
  total_credit_limit_nzd: number;
  total_credit_owed_nzd: number;
  total_available_credit_nzd: number;
  credit_utilization_pct: number;
  backstop_weeks: number;
  credit_card_available_nzd: number;
  credit_line_available_nzd: number;
  account_count: number;
}

export interface RunwayTierBreakdown {
  cash_balance: number;
  growth_balance: number;
  locked_balance: number;
  total_liquid_balance: number;
  total_liabilities?: number;
  net_worth?: number;
  emergency_weeks: number;
  growth_weeks: number | null;
  locked_weeks?: number | null;
  is_perpetual: boolean;
  perpetual_threshold_weekly_income: number;
  weekly_burn_rate: number;
  variable_weekly_burn?: number;
  recurring_weekly_burn?: number;
  this_week_variable_spend?: number;
  tier_labels?: Record<string, string>;
  credit_backstop?: CreditBackstopSummary;
}

export interface RunwayData {
  as_of_date: string;
  primary_runway_weeks: number;
  primary_runway_years: number;
  is_perpetual: boolean;
  time_banked_this_week: number;
  weekly_spend_this_week: number;
  weekly_budget_target: number;
  breakdown: RunwayTierBreakdown;
  categories?: string[];
}

export interface RunwayScenarioResult {
  simulated_runway_weeks: number | null;
  simulated_runway_years: number | null;
  is_perpetual: boolean;
  delta_weeks_compared_to_baseline: number | null;
  loan_free_date?: string | null;
  loan_weekly_relief?: number;
  total_liabilities?: number;
  simulated_net_worth?: number;
}

export type LoanType = 'borrowed' | 'lent';

export interface LoanCreatePayload {
  name: string;
  lender: string;
  loan_type?: LoanType;
  principal_amount: number;
  annual_interest_rate: number;
  term_months: number;
  monthly_payment: number;
  start_date: string;
  asset_value?: number | null;
  currency?: string;
  notes?: string | null;
}

export interface LoanPaymentItem {
  id: number;
  transaction_date: string;
  amount: number;
  currency: string;
  amount_nzd: number;
  applied_amount?: number;
  loan_payment_amount?: number | null;
  split_id?: number | null;
  notes?: string | null;
  entry_type?: 'repayment' | 'disbursement';
  merchant: string;
  account_id: number;
  account_name?: string | null;
  category: string;
}

export interface LoanItem extends LoanCreatePayload {
  id: number;
  loan_type?: LoanType;
  currency: string;
  is_active: boolean;
  payments_made: number;
  payments_remaining: number;
  payoff_date?: string | null;
  next_payment_date?: string | null;
  remaining_principal: number;
  principal_paid: number;
  remaining_interest: number;
  weekly_payment_equivalent: number;
  net_worth_impact: number;
  total_paid_amount?: number;
  interest_paid?: number;
  last_payment_date?: string | null;
  is_payment_due?: boolean;
  linked_payments?: LoanPaymentItem[];
  disbursements?: LoanPaymentItem[];
}

export interface LoansSummaryResponse {
  loans: LoanItem[];
  total_liabilities: number;
  total_receivables?: number;
  total_asset_value: number;
  net_loan_impact: number;
  total_monthly_payment: number;
  total_weekly_payment: number;
  latest_payoff_date?: string | null;
}

export interface RunwayAiSynthesisResult {
  headline: string;
  recommendations: string[];
  rationale: string;
  research_citation: string;
  impact_summary: string;
  is_llm_generated: boolean;
  simulated_runway_weeks?: number | null;
  simulated_runway_years?: number | null;
  is_perpetual: boolean;
  delta_weeks_compared_to_baseline?: number | null;
}

export interface ParsedTransaction {
  transaction_date: string;
  amount: number;
  merchant: string;
  raw_description: string;
  category: string;
  currency?: string;
}

export interface StatementParseResult {
  institution: string;
  account_number_masked?: string;
  account_name?: string;
  account_type?: AccountType | null;
  start_date?: string;
  end_date?: string;
  opening_balance?: number;
  closing_balance?: number;
  closing_balance_is_credit?: boolean;
  currency: string;
  transaction_count: number;
  transactions: ParsedTransaction[];
  matched_account_id?: number | null;
  matched_account_name?: string | null;
  account_match_reason?: string | null;
  committed?: boolean;
  account_id?: number | null;
  committed_account_name?: string | null;
  account_created?: boolean;
  transactions_created?: number;
  transactions_skipped?: number;
  snapshot_upserted?: boolean;
}

export interface InstitutionInfo {
  name: string;
  default_tier: 'cash' | 'growth' | 'locked';
  default_type: AccountType;
  currency: string;
}

export type RecurrenceType =
  | 'weekly'
  | 'fortnightly'
  | 'monthly'
  | 'quarterly'
  | 'annual'
  | 'one-off';

export interface TransactionSplitItem {
  id: number;
  transaction_id: number;
  amount: number;
  category: string;
  tags: string[];
  loan_id?: number | null;
  loan_name?: string | null;
  loan_type?: LoanType | null;
  notes?: string | null;
}

export interface TransactionSplitInput {
  amount: number;
  category: string;
  tags?: string[];
  loan_id?: number | null;
  notes?: string | null;
}

export type ReceiptDocumentType = 'receipt' | 'payslip';

export interface Transaction {
  id: number;
  transaction_date: string;
  account_id: number;
  account_name?: string | null;
  amount: number;
  currency: string;
  merchant: string;
  category: string;
  raw_description?: string | null;
  notes?: string | null;
  raw_hash?: string;
  has_receipt?: boolean;
  is_receipt_split?: boolean;
  is_amortized_commitment?: boolean;
  amortized_period_amount_nzd?: number | null;
  amortized_cadence?: 'week' | 'month' | null;
  excluded_from_period_budget?: boolean;
  receipt_id?: number | null;
  receipt_document_type?: ReceiptDocumentType | null;
  linked_transaction_id?: number | null;
  linked_account_name?: string | null;
  linked_amount?: number | null;
  linked_currency?: string | null;
  counterpart_account_id?: number | null;
  counterpart_account_name?: string | null;
  counterpart_account_type?: AccountType | string | null;
  loan_id?: number | null;
  loan_name?: string | null;
  loan_type?: LoanType | null;
  loan_payment_amount?: number | null;
  exchange_rate?: number | null;
  fee_amount?: number | null;
  tags?: string[];
  recurrence?: RecurrenceType | null;
  splits?: TransactionSplitItem[];
  is_split?: boolean;
  created_at?: string;
}

export type BudgetPeriod = 'weekly' | 'monthly' | 'annual';

export interface BudgetRule {
  id: number;
  category: string;
  weekly_limit: number;
  monthly_limit: number;
  annual_limit?: number;
  budget_period?: BudgetPeriod;
  is_active: boolean;
}

export interface CategoryBurnEstimate {
  category: string;
  parent_category?: string | null;
  variable_weekly_burn: number;
  recurring_weekly_burn: number;
  average_weekly_burn: number;
  suggested_monthly_limit: number;
  suggested_annual_limit?: number;
  budget_period?: BudgetPeriod;
  variable_percentage?: number;
  total_percentage?: number;
}

export interface RecurringCommitmentItem {
  transaction_id: number;
  merchant: string;
  category: string;
  recurrence: string;
  last_charged_date: string;
  original_amount: number;
  currency: string;
  amount_nzd: number;
  weekly_nzd: number;
  monthly_nzd: number;
  percentage_of_recurring: number;
}

export interface AverageBurnReportResponse {
  lookback_weeks: number;
  as_of_date: string;
  variable_weekly_burn: number;
  recurring_weekly_burn: number;
  effective_weekly_burn: number;
  categories: CategoryBurnEstimate[];
  recurring_commitments?: RecurringCommitmentItem[];
}

export interface CategorySpendingReport {
  category: string;
  parent_category?: string | null;
  total_spend: number;
  transaction_count: number;
  actual_transaction_count?: number;
  amortized_count?: number;
  percentage: number;
  budget_limit?: number | null;
  percent_used?: number | null;
  is_over_budget: boolean;
  warning_level: 'normal' | 'warning' | 'danger';
  is_transfer?: boolean;
  budget_period?: BudgetPeriod;
  annual_limit?: number | null;
}

export interface SpendingBreakdownResponse {
  period: 'week' | 'month' | 'annual' | 'all';
  start_date?: string | null;
  end_date?: string | null;
  total_spend: number;
  total_income: number;
  total_transfers?: number;
  net_savings: number;
  categories: CategorySpendingReport[];
  over_budget_count: number;
}

export interface TagCategoryBreakdownItem {
  category: string;
  total_spend: number;
  transaction_count: number;
  percentage: number;
}

export interface TagSpendingSummaryItem {
  tag: string;
  total_spend: number;
  transaction_count: number;
  first_date: string;
  last_date: string;
  categories: TagCategoryBreakdownItem[];
}

export interface TagSpendingSummaryResponse {
  period: string;
  start_date?: string | null;
  end_date?: string | null;
  total_tagged_spend: number;
  tags: TagSpendingSummaryItem[];
}

export type RuleDirection = 'outflow' | 'inflow';

export interface CategorizationRule {
  id: number;
  name: string;
  description_pattern: string;
  match_type: 'contains' | 'exact' | 'starts_with';
  amount_equals?: number | null;
  min_amount?: number | null;
  max_amount?: number | null;
  direction?: RuleDirection | null;
  target_category: string;
  target_tags?: string[];
  target_recurrence?: RecurrenceType | null;
  rename_merchant?: string | null;
  counterpart_account_id?: number | null;
  counterpart_account_name?: string | null;
  loan_id?: number | null;
  loan_name?: string | null;
  loan_type?: LoanType | null;
  priority: number;
  is_active: boolean;
  match_count: number;
  created_at: string;
  updated_at: string;
}

export interface CategorizationRuleCreate {
  name: string;
  description_pattern: string;
  match_type?: 'contains' | 'exact' | 'starts_with';
  amount_equals?: number | null;
  min_amount?: number | null;
  max_amount?: number | null;
  direction?: RuleDirection | null;
  target_category: string;
  target_tags?: string[];
  target_recurrence?: RecurrenceType | null;
  rename_merchant?: string | null;
  counterpart_account_id?: number | null;
  loan_id?: number | null;
  priority?: number;
  is_active?: boolean;
  apply_retroactively?: boolean;
}

export interface CategorizationRuleUpdate {
  name?: string;
  description_pattern?: string;
  match_type?: 'contains' | 'exact' | 'starts_with';
  amount_equals?: number | null;
  min_amount?: number | null;
  max_amount?: number | null;
  direction?: RuleDirection | null;
  target_category?: string;
  target_tags?: string[];
  target_recurrence?: RecurrenceType | null;
  rename_merchant?: string | null;
  counterpart_account_id?: number | null;
  loan_id?: number | null;
  priority?: number;
  is_active?: boolean;
  apply_retroactively?: boolean;
}

export interface ReceiptItem {
  id: number;
  receipt_id: number;
  product_id?: number | null;
  item_name: string;
  brand?: string | null;
  quantity: number;
  unit_price: number;
  discount_amount?: number | null;
  total_price: number;
  category: string;
  domain?: string | null;
  product_type?: string | null;
  tags?: string[];
  inherited_tags?: string[];
  volume_ml?: string | null;
  notes?: string | null;
  created_at: string;
}

export interface Receipt {
  id: number;
  transaction_id?: number | null;
  document_type?: ReceiptDocumentType;
  receipt_date: string;
  merchant: string;
  total_amount: number;
  currency: string;
  tax_amount?: number | null;
  status: 'unlinked' | 'needs_review' | 'matched' | 'verified';
  order_number?: string | null;
  source_email_message_id?: string | null;
  image_path?: string | null;
  image_mime_type?: string | null;
  image_filename?: string | null;
  has_image?: boolean;
  is_processed?: boolean;
  raw_text?: string | null;
  notes?: string | null;
  items: ReceiptItem[];
  created_at: string;
  updated_at: string;
}

export interface ReceiptHeaderUpdatePayload {
  receipt_date?: string;
  merchant?: string;
  total_amount?: number;
  currency?: string;
  order_number?: string | null;
  notes?: string | null;
}

export interface ReceiptTransactionCandidate {
  transaction_id: number;
  transaction_date: string;
  merchant: string | null;
  raw_description: string;
  amount: number;
  currency: string;
  account_id: number;
  account_name: string | null;
  original_amount?: number | null;
  original_currency?: string | null;
  estimated_receipt_amount?: number | null;
  confidence: number;
  match_reason: string;
}

export interface ProductStatisticItem {
  item_name: string;
  brand?: string | null;
  category: string;
  domain?: string | null;
  product_type?: string | null;
  volume_ml?: string | null;
  purchase_count: number;
  total_spent: number;
  unit_price_latest: number;
  first_purchased: string;
  last_purchased: string;
  avg_days_between_purchases?: number | null;
  estimated_depletion_date?: string | null;
}

export interface ProductStatisticsResponse {
  domain?: string | null;
  total_products: number;
  total_spend: number;
  products: ProductStatisticItem[];
}

export interface PricePoint {
  date: string;
  merchant: string;
  unit_price: number;
  discount_amount?: number | null;
  total_price: number;
  quantity: number;
  receipt_id: number;
  receipt_item_id: number;
}

export interface Product {
  id: number;
  name: string;
  brand?: string | null;
  category: string;
  domain?: string | null;
  tags: string[];
  volume_ml?: string | null;
  notes?: string | null;
  rating?: number | null;
  is_favorite: boolean;
  purchase_count: number;
  total_spent: number;
  latest_price?: number | null;
  lowest_price?: number | null;
  highest_price?: number | null;
  average_price?: number | null;
  price_change_latest?: number | null;
  first_purchased?: string | null;
  last_purchased?: string | null;
  avg_days_between_purchases?: number | null;
  estimated_depletion_date?: string | null;
  price_history: PricePoint[];
  created_at: string;
  updated_at: string;
}

export interface ProductListResponse {
  total_count: number;
  all_tags: string[];
  products: Product[];
}

export interface ProductUpdatePayload {
  name?: string;
  brand?: string | null;
  category?: string;
  domain?: string | null;
  tags?: string[];
  volume_ml?: string | null;
  notes?: string | null;
  rating?: number | null;
  is_favorite?: boolean;
}

export type PeriodType = 'week' | 'last_week' | 'month' | 'last_month' | 'annual' | 'custom' | 'all';

export type CashflowDirection = 'inflow' | 'outflow';

export interface CashflowTransactionsPage {
  transactions: Transaction[];
  totalCount: number;
}

export interface SyncAccountSummary {
  account_id: number;
  account_name: string;
  institution: string;
  currency: string;
  balance?: number | null;
  transactions_created: number;
  transactions_skipped: number;
}

export interface SyncResult {
  provider: string;
  accounts_synced: number;
  transactions_created: number;
  transactions_skipped: number;
  snapshots_updated: number;
  accounts: SyncAccountSummary[];
}

export type AmortizePeriod = 'annual' | null;

export interface CategoryItem {
  id: number;
  name: string;
  parent_id: number | null;
  parent_name: string | null;
  is_system: boolean;
  is_active: boolean;
  amortize_period: AmortizePeriod;
  sort_order: number;
  transaction_count: number;
  rule_count: number;
  child_count: number;
  has_budget_rule: boolean;
  budget_period: BudgetPeriod | null;
  weekly_limit: number | null;
  monthly_limit: number | null;
  annual_limit: number | null;
}

export interface CategoryCreatePayload {
  name: string;
  parent_id?: number | null;
  amortize_period?: AmortizePeriod;
  sort_order?: number;
}

export interface CategoryUpdatePayload {
  name?: string;
  parent_id?: number | null;
  amortize_period?: AmortizePeriod;
  is_active?: boolean;
  sort_order?: number;
}

export interface CategoryDeleteResult {
  deleted_id: number;
  deleted_name: string;
  reassigned_to: string;
  transactions_reassigned: number;
  rules_reassigned: number;
  receipt_items_reassigned: number;
  products_reassigned: number;
  children_promoted: number;
}




