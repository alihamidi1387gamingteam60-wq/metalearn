/** Sandbox credit must never be mounted for production, even with a mistaken opt-in. */
export function isDemoWalletEnabled(nodeEnv: string, optIn: string | undefined): boolean {
  return nodeEnv === 'development' && optIn === 'true';
}
