import { readFileSync, statSync } from 'node:fs';
import {
  INITIAL_AUDIT_LOGS,
  INITIAL_CUSTOMERS,
  INITIAL_INVOICES,
  INITIAL_LEDGER_ENTRIES,
  INITIAL_LOYALTY_ACCOUNTS,
  INITIAL_STORES,
  INITIAL_SUBSCRIPTIONS,
  INITIAL_WALLET_PASSES
} from './liveStore';

export type MigrationDryRunStatus = 'passed' | 'warning' | 'failed';

export type MigrationDryRunCheck = {
  id: string;
  label: string;
  sourceCount?: number;
  targetCount?: number;
  status: MigrationDryRunStatus;
  details: string;
};

export type MigrationDryRunResult = {
  phase: 10;
  status: MigrationDryRunStatus;
  executedAt: string;
  evidenceSource: 'contract' | 'laravel-staging';
  checks: MigrationDryRunCheck[];
  passed: number;
  warning: number;
  failed: number;
};

type StagingMigrationReport = {
  schemaVersion: 1;
  environment: 'staging';
  executor: 'laravel';
  generatedAt: string;
  datasets: Record<string, number>;
  integrity: {
    crossTenantViolations: number;
    orphanedLoyaltyAccounts: number;
    orphanedLedgerEntries: number;
    orphanedWalletPasses: number;
    orphanedInvoices: number;
  };
};

const expectedDatasets = () => ({
  stores: INITIAL_STORES.length,
  customers: INITIAL_CUSTOMERS.length,
  loyaltyAccounts: INITIAL_LOYALTY_ACCOUNTS.length,
  ledgerEntries: INITIAL_LEDGER_ENTRIES.length,
  walletPasses: INITIAL_WALLET_PASSES.length,
  subscriptions: INITIAL_SUBSCRIPTIONS.length,
  invoices: INITIAL_INVOICES.length,
  auditLogs: INITIAL_AUDIT_LOGS.length
});

const summarize = (input: Omit<MigrationDryRunResult, 'passed' | 'warning' | 'failed' | 'status'>): MigrationDryRunResult => {
  const totals = input.checks.reduce<Record<MigrationDryRunStatus, number>>((acc, check) => {
    acc[check.status] += 1;
    return acc;
  }, { passed: 0, warning: 0, failed: 0 });

  return {
    ...input,
    status: totals.failed ? 'failed' : totals.warning ? 'warning' : 'passed',
    passed: totals.passed,
    warning: totals.warning,
    failed: totals.failed
  };
};

const contractChecks = (): MigrationDryRunCheck[] => Object.entries(expectedDatasets()).map(([id, count]) => ({
  id: `contract-${id}`,
  label: id,
  sourceCount: count,
  targetCount: count,
  status: 'passed',
  details: 'Contract data shape and expected count are internally consistent.'
}));

const readStagingReport = (): StagingMigrationReport | undefined => {
  const reportPath = process.env.MIGRATION_DRY_RUN_REPORT_PATH?.trim();
  if (!reportPath) return undefined;

  try {
    const stats = statSync(reportPath);
    if (stats.size > 1024 * 1024) return undefined;
    return JSON.parse(readFileSync(reportPath, 'utf8')) as StagingMigrationReport;
  } catch {
    return undefined;
  }
};

export const migrationDryRun = (): MigrationDryRunResult => {
  const report = readStagingReport();

  if (!report) {
    return summarize({
      phase: 10,
      executedAt: new Date().toISOString(),
      evidenceSource: 'contract',
      checks: [
        ...contractChecks(),
        {
          id: 'laravel-staging-evidence',
          label: 'Laravel staging evidence',
          status: 'warning',
          details: 'No valid MIGRATION_DRY_RUN_REPORT_PATH report from a Laravel staging run is available.'
        }
      ]
    });
  }

  const expected = expectedDatasets();
  const datasetChecks = Object.entries(expected).map(([id, sourceCount]) => {
    const targetCount = report.datasets?.[id];
    const matches = typeof targetCount === 'number' && targetCount === sourceCount;

    return {
      id: `laravel-${id}`,
      label: id,
      sourceCount,
      targetCount,
      status: matches ? 'passed' : 'failed' as MigrationDryRunStatus,
      details: matches
        ? 'Laravel staging count matches the contract source count.'
        : 'Laravel staging count does not match the contract source count.'
    };
  });
  const integrity = report.integrity;
  const integrityValues = integrity
    ? Object.values(integrity)
    : [];
  const integrityPassed = report.schemaVersion === 1 &&
    report.environment === 'staging' &&
    report.executor === 'laravel' &&
    !Number.isNaN(Date.parse(report.generatedAt)) &&
    integrityValues.length === 5 &&
    integrityValues.every((value) => value === 0);

  return summarize({
    phase: 10,
    executedAt: report.generatedAt,
    evidenceSource: 'laravel-staging',
    checks: [
      ...datasetChecks,
      {
        id: 'laravel-integrity',
        label: 'Tenant and relation integrity',
        status: integrityPassed ? 'passed' : 'failed',
        details: integrityPassed
          ? 'Laravel staging reported zero cross-tenant and orphaned-record violations.'
          : 'The report is invalid or contains tenant / relation integrity violations.'
      }
    ]
  });
};
