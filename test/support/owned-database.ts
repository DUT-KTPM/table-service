export function ownedTestDatabaseUrl(): string {
  const value = process.env.TEST_DATABASE_URL;
  if (!value) throw new Error('A separate owned TEST_DATABASE_URL is required');
  const identity = (url: string) => {
    const parsed = new URL(url);
    return parsed.hostname.replace('-pooler.', '.') + parsed.pathname;
  };
  for (const runtime of [
    process.env.DATABASE_URL,
    process.env.DIRECT_DATABASE_URL,
  ]) {
    if (runtime && identity(runtime) === identity(value))
      throw new Error(
        'Test and runtime databases must be separate owned targets',
      );
  }
  return value;
}
