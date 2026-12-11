<template>
  <div v-loading="loading" class="social-callback"></div>
</template>

<script setup lang="ts">
import { login, callback } from '@/api/login';
import { LoginData } from '@/api/types';
import { setToken, getToken } from '@/utils/auth';
import cache from '@/plugins/cache';
import { extractErrorMessage, isHandledRequestError } from '@/utils/request';

const route = useRoute();
const loading = ref(true);

/**
 * 接收Route传递的参数
 * @param {Object} route.query.
 */
const code = route.query.code as string;
const state = route.query.state as string;
const source = route.query.source as string;
const isBinding = Boolean(getToken());
const returnUrl = import.meta.env.VITE_APP_CONTEXT_PATH + (isBinding ? 'user/profile?section=applications' : 'index');

const processResponse = async (res: any) => {
  if (res.code !== 200) {
    throw new Error(res.msg);
  }
  if (!isBinding && res.data?.access_token) {
    setToken(res.data.access_token);
  }
  ElMessage.success(res.msg);
  setTimeout(() => {
    location.href = returnUrl;
  }, 2000);
};

const handleError = async (error: unknown) => {
  const message = (typeof error === 'string' ? error : await extractErrorMessage(error)) || '授权失败，请重试';
  if (isBinding) {
    // 回到授权列表后展示原因，避免跳转前的短暂提示来不及阅读。
    cache.session.set('profileSocialError', message);
    location.replace(returnUrl);
    return;
  }
  if (!isHandledRequestError(error)) ElMessage.error(message);
  setTimeout(() => {
    location.href = returnUrl;
  }, 2000);
};

const callbackByCode = async (data: LoginData) => {
  try {
    const res = await callback(data);
    await processResponse(res);
    loading.value = false;
  } catch (error) {
    await handleError(error);
  }
};

const loginByCode = async (data: LoginData) => {
  try {
    const res = await login(data);
    await processResponse(res);
    loading.value = false;
  } catch (error) {
    await handleError(error);
  }
};

const init = async () => {
  const data: LoginData = {
    socialCode: code,
    socialState: state,
    source: source,
    clientId: import.meta.env.VITE_APP_CLIENT_ID,
    grantType: 'social'
  };

  if (!isBinding) {
    await loginByCode(data);
  } else {
    await callbackByCode(data);
  }
};

onMounted(() => {
  nextTick(() => {
    init();
  });
});
</script>
