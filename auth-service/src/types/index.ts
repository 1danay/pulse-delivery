export type UpdateSessionData = Partial<{
  userAgent: string;
  ip: string | null;
  lastActivityAt: Date;
  hashedRefresh: string;
  expiresAt: Date;
}>;
