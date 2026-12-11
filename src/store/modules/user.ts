import { to } from 'await-to-js';
import { defineStore } from 'pinia';
import { onScopeDispose, ref } from 'vue';
import type { UserInfo } from '@/api/system/user/types';
import type { LoginData, LoginResult } from '@/api/types';
import type { RuoYiAjaxResult } from '@/utils/api-types';
import { getInfo as getUserInfo, login as loginApi, logout as logoutApi } from '@/api/login';
import defAva from '@/assets/images/profile.jpg';
import { getToken, removeToken, setToken } from '@/utils/auth';

export const useUserStore = defineStore('user', () => {
  const token = ref(getToken());
  const name = ref('');
  const nickname = ref('');
  const userId = ref<string | number>('');
  const avatar = ref(defAva);
  let avatarObjectUrl: string | undefined;
  let avatarBlob: Blob | undefined;
  let avatarRequest: AbortController | undefined;
  let avatarVersion = 0;
  const roles = ref<Array<string>>([]); // 用户角色编码集合 → 判断路由权限
  const permissions = ref<Array<string>>([]); // 用户权限编码集合 → 判断按钮权限

  /**
   * 登录
   * @param userInfo
   * @returns
   */
  const login = async (userInfo: LoginData): Promise<void> => {
    const [err, res] = await to(loginApi(userInfo));
    if (res) {
      const data = (res as RuoYiAjaxResult<LoginResult>).data;
      if (!data?.access_token) {
        return Promise.reject(err);
      }
      setToken(data.access_token);
      token.value = data.access_token;
      return Promise.resolve();
    }
    return Promise.reject(err);
  };

  // 获取用户信息
  const getInfo = async (): Promise<void> => {
    const [err, res] = await to(getUserInfo());
    if (res) {
      const data = (res as RuoYiAjaxResult<UserInfo>).data;
      if (!data?.user) {
        return Promise.reject(err);
      }
      const user = data.user;
      const profile = user.avatarUrl == '' || user.avatarUrl == null ? defAva : user.avatarUrl;

      if (data.roles && data.roles.length > 0) {
        // 验证返回的roles是否是一个非空数组
        roles.value = data.roles;
        permissions.value = data.permissions;
      } else {
        roles.value = ['ROLE_DEFAULT'];
      }
      name.value = user.userName;
      nickname.value = user.nickName;
      if (userId.value !== user.userId) setAvatar(profile);
      userId.value = user.userId;
      // 图片下载失败不影响登录和权限初始化；已有缓存仍可继续显示。
      if (!avatar.value) avatar.value = profile;
      void cacheAvatar(profile).catch(() => {});
      return Promise.resolve();
    }
    return Promise.reject(err);
  };

  // 注销
  const logout = async (): Promise<void> => {
    await logoutApi();
    token.value = '';
    roles.value = [];
    permissions.value = [];
    setAvatar(defAva);
    removeToken();
  };

  const setAvatar = (value: string) => {
    avatarVersion++;
    avatarRequest?.abort();
    avatarRequest = undefined;
    const previousUrl = avatarObjectUrl;
    avatarObjectUrl = undefined;
    avatarBlob = undefined;
    avatar.value = value || defAva;
    if (previousUrl) URL.revokeObjectURL(previousUrl);
  };

  /**
   * 缓存头像图片，避免临时签名地址过期后无法显示或裁剪。
   * 远程图片每次调用重新获取；无头像时直接使用本地默认图，上传成功后可传入已导出的 Blob。
   */
  const cacheAvatar = async (source: string | Blob): Promise<void> => {
    if (!source || source === defAva) {
      setAvatar(defAva);
      return;
    }
    const version = ++avatarVersion;
    avatarRequest?.abort();
    const request = new AbortController();
    avatarRequest = request;
    const timeout = setTimeout(() => request.abort(), 15000);
    try {
      let blob: Blob;
      if (typeof source === 'string') {
        const response = await fetch(source, { cache: 'no-store', signal: request.signal });
        if (!response.ok) throw new Error('头像图片加载失败');
        blob = await response.blob();
      } else {
        blob = source;
      }
      if (version !== avatarVersion) return;
      if (!blob.size || !blob.type.startsWith('image/')) throw new Error('头像图片格式无效');
      const previousUrl = avatarObjectUrl;
      avatarObjectUrl = URL.createObjectURL(blob);
      avatarBlob = blob;
      avatar.value = avatarObjectUrl;
      if (previousUrl) URL.revokeObjectURL(previousUrl);
    } catch (error) {
      if (version === avatarVersion) throw error;
    } finally {
      clearTimeout(timeout);
      if (version === avatarVersion) avatarRequest = undefined;
    }
  };

  /**
   * 获取缓存的头像文件，裁剪窗口可创建独立地址，不受缓存刷新影响。
   * @returns 头像文件；尚未缓存时为 undefined
   */
  const getAvatarBlob = () => avatarBlob;

  onScopeDispose(() => {
    avatarVersion++;
    avatarRequest?.abort();
    if (avatarObjectUrl) URL.revokeObjectURL(avatarObjectUrl);
  });

  return {
    userId,
    name,
    token,
    nickname,
    avatar,
    roles,
    permissions,
    login,
    getInfo,
    logout,
    setAvatar,
    cacheAvatar,
    getAvatarBlob
  };
});
