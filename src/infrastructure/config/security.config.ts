import { createPublicKey, KeyObject } from 'node:crypto';
export interface SecurityConfig {
  publicKey: KeyObject;
  userServiceUrl: string;
  userServiceToken: string;
  timeoutMs: number;
  callers: Record<string, string>;
}
export function securityConfig(env: NodeJS.ProcessEnv): SecurityConfig {
  const required = (name: string): string => {
    const value = env[name];
    if (!value?.trim()) throw new Error(name + ' is required');
    return value;
  };
  let publicKey: KeyObject;
  try {
    const pem = required('JWT_PUBLIC_KEY').replace(/\\n/g, '\n');
    if (
      !pem.includes('-----BEGIN PUBLIC KEY-----') &&
      !pem.includes('-----BEGIN RSA PUBLIC KEY-----')
    )
      throw new Error();
    publicKey = createPublicKey(pem);
    if (
      publicKey.asymmetricKeyType !== 'rsa' ||
      (publicKey.asymmetricKeyDetails?.modulusLength ?? 0) < 2048
    )
      throw new Error();
  } catch {
    throw new Error(
      'JWT_PUBLIC_KEY must be an RSA public key of at least 2048 bits',
    );
  }
  let url: URL;
  try {
    url = new URL(required('USER_SERVICE_URL'));
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.pathname !== '/' ||
      url.search ||
      url.hash
    )
      throw new Error();
  } catch {
    throw new Error(
      'USER_SERVICE_URL must be an HTTP origin without credentials',
    );
  }
  const timeout = env.USER_SERVICE_TIMEOUT_MS || '3000';
  if (!/^\d+$/.test(timeout) || Number(timeout) < 1 || Number(timeout) > 30000)
    throw new Error('USER_SERVICE_TIMEOUT_MS must be between 1 and 30000');
  const userServiceToken = required('TABLE_TO_USER_SERVICE_TOKEN');
  const order = required('ORDER_SERVICE_TOKEN');
  const billing = required('BILLING_SERVICE_TOKEN');
  if (new Set([userServiceToken, order, billing]).size !== 3)
    throw new Error('Service tokens must be different for each caller');
  return {
    publicKey,
    userServiceUrl: url.origin,
    userServiceToken,
    timeoutMs: Number(timeout),
    callers: { order, billing },
  };
}
