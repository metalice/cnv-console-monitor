export type QuarantineLogDto = {
  action: string;
  actor: string | null;
  createdAt: string;
  details: Record<string, unknown> | null;
  id: string;
  quarantineId: string;
};
