export interface UserAuthStatusResponse {
  data: { id: string; role: 'MANAGER' | 'STAFF'; status: 'ACTIVE' | 'LOCKED' };
}
