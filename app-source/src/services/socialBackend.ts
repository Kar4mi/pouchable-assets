import type { MemberProgressPayload } from '../utils/circleSync';

/**
 * Cloud-ready contract for live auth (Sign in with Apple / Email) and real-time Circles
 * (e.g. Supabase Auth + Postgres RLS). Right now Pouchable runs 100% local-first with
 * share codes (`PCH1-...`) so Expo Go and offline installs work with zero server cost.
 */
export interface SocialBackendAdapter {
  isConfigured: () => boolean;
  signInWithApple?: () => Promise<{ userId: string; email?: string } | null>;
  publishSnapshot?: (circleId: string, snapshot: MemberProgressPayload) => Promise<boolean>;
  fetchCircleMembers?: (circleId: string) => Promise<MemberProgressPayload[]>;
  reportMember?: (memberId: string, reason: string) => Promise<boolean>;
}

let activeBackend: SocialBackendAdapter = {
  isConfigured: () => false,
};

export function registerSocialBackend(adapter: SocialBackendAdapter): void {
  activeBackend = adapter;
}

export function getSocialBackend(): SocialBackendAdapter {
  return activeBackend;
}
