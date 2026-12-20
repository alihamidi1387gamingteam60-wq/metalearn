export interface EmailProvider {
  sendVerificationCode(email: string, code: string): Promise<void>;
  sendRecoveryCode(email: string, code: string): Promise<void>;
  sendPasswordChangedNotice(email: string): Promise<void>;
}
