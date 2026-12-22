/** Local opt-in diagnostics contain only fixed labels; never include input, provider or SQL messages. */
export type RegistrationDiagnostic = (stage: 'validation' | 'rate_limit' | 'account_creation', detail: string) => void;
const codes: Readonly<Record<string, string>> = Object.freeze({
  ER_NO_SUCH_TABLE: 'database_missing_table', ER_BAD_DB_ERROR: 'database_missing',
  ER_ACCESS_DENIED_ERROR: 'database_access_denied', ER_DBACCESS_DENIED_ERROR: 'database_access_denied',
  ER_BAD_FIELD_ERROR: 'database_schema_mismatch', ER_NO_REFERENCED_ROW_2: 'database_reference_missing',
  ER_DATA_TOO_LONG: 'database_value_too_long', ER_BAD_NULL_ERROR: 'database_required_value',
  ER_NO_DEFAULT_FOR_FIELD: 'database_missing_default', ER_WARN_DATA_OUT_OF_RANGE: 'database_value_out_of_range',
  ER_TRUNCATED_WRONG_VALUE_FOR_FIELD: 'database_invalid_value', ER_TRUNCATED_WRONG_VALUE: 'database_invalid_value',
  ER_LOCK_DEADLOCK: 'database_deadlock', ER_LOCK_WAIT_TIMEOUT: 'database_lock_timeout',
  ECONNREFUSED: 'database_connection_refused', ENOTFOUND: 'database_dns', ETIMEDOUT: 'database_timeout'
});
export function classifyRegistrationError(error: unknown): string {
  let current = error;
  for (let i = 0; i < 4 && current && typeof current === 'object'; i++) {
    const item = current as { code?: unknown; cause?: unknown };
    if (typeof item.code === 'string' && Object.hasOwn(codes, item.code)) return codes[item.code];
    current = item.cause;
  }
  return 'unclassified';
}
