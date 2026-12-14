import type { R } from '@/api/types';
import request from '@/api/request';
import type { SocialAuthVO } from './types';

export function authRouterUrl(source: string) {
  return request<R<string>>({
    url: `/auth/binding/${source}`,
    method: 'get'
  });
}

export function authUnlock(authId: string | number) {
  return request<R>({
    url: `/auth/unlock/${authId}`,
    method: 'delete'
  });
}

export function getAuthList() {
  return request<R<SocialAuthVO[]>>({
    url: '/system/user/profile/social',
    method: 'get'
  });
}

export function getAuthPlatforms() {
  return request<R<string[]>>({ url: '/auth/social/binding', method: 'get' });
}
