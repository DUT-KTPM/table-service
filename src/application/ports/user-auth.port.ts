export type Role = 'MANAGER' | 'STAFF';
export interface UserAuthOutput {
  id: string;
  role: Role;
  status: 'ACTIVE' | 'LOCKED';
}
export interface UserAuthPort {
  getAuthStatus(id: string): Promise<UserAuthOutput | null>;
}
export interface AccessTokenPort {
  verify(token: string): string;
}
export interface ServiceCredentialsPort {
  authenticate(name: string, token: string): boolean;
}
