export const OWNER_EMAIL: string;
export function assertTestDatabase(databaseUrl: string): void;
export interface TestApi {
  url: string;
  databaseUrl: string;
  storageDir: string;
  stop(): Promise<void>;
}
export function startTestApi(options: { port: number; webUrl?: string }): Promise<TestApi>;
