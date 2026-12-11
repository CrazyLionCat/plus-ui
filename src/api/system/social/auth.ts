import request from '@/utils/request';
import type { AxiosPromise } from '@/utils/api-types';

/** 获取已配置的第三方授权平台标识。 */
export function getAuthPlatforms(): AxiosPromise<string[]> {
  return request({
    url: '/auth/social/binding',
    method: 'get'
  });
}

// 获取跳转URL
export function authRouterUrl(source: string) {
  return request({
    url: '/auth/binding/' + source,
    method: 'get'
  });
}

/** 解绑第三方账号，传入绑定记录 ID。 */
export function authUnlock(socialId: string | number, showError = true) {
  return request({
    url: '/auth/unlock/' + socialId,
    showError,
    method: 'delete'
  });
}
