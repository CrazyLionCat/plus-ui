import type { LoadingInstance } from 'element-plus';
import axiosModule from 'axios';
import { HttpStatus } from '@/enums/RespEnum';
import { getLanguage } from '@/lang';
import cache from '@/plugins/cache';
import router from '@/router';
import { useUserStore } from '@/store/modules/user';
import { getToken } from '@/utils/auth';
import { checkPublicKey, seal, submitDigest, unpack } from '@/utils/crypto';
import { errorCode } from '@/utils/errorCode';
import { blobValidate, tansParams } from '@/utils/ruoyi';
import { saveBlob } from '@/utils/save';

/** axios 1.13 + TS6：默认导出在类型上会被解析为不可调用的 export= 形态 */
const axios = axiosModule as any;

const encryptHeader = 'encrypt-key';
if (import.meta.env.VITE_APP_ENCRYPT === 'true') checkPublicKey(import.meta.env.VITE_APP_SM2_PUBLIC_KEY);
let downloadLoadingInstance: LoadingInstance | undefined;
// 是否显示重新登录
export const isRelogin = { show: false };

function createHandledError(message: string, handled = true) {
  const error = new Error(message) as Error & { isHandled?: boolean };
  error.isHandled = handled;
  return error;
}

export function isHandledRequestError(error: unknown) {
  return Boolean((error as { isHandled?: boolean } | undefined)?.isHandled);
}

function normalizeErrorMessage(message?: string) {
  if (!message) {
    return undefined;
  }
  if (message === 'Network Error') {
    return '后端接口连接异常';
  }
  if (message.includes('timeout')) {
    return '系统接口请求超时';
  }
  if (message.includes('Request failed with status code')) {
    return '系统接口' + message.slice(-3) + '异常';
  }
  return message;
}

async function parseResponseErrorData(data: unknown): Promise<string | undefined> {
  if (!data) {
    return undefined;
  }

  if (data instanceof Blob) {
    return parseResponseErrorData(await data.text());
  }

  if (data instanceof ArrayBuffer) {
    return parseResponseErrorData(new TextDecoder().decode(data));
  }

  if (typeof data === 'string') {
    const text = data.trim();
    if (!text) {
      return undefined;
    }
    try {
      return parseResponseErrorData(JSON.parse(text));
    } catch {
      return text;
    }
  }

  if (typeof data === 'object') {
    const payload = data as Record<string, any>;
    return payload.msg || payload.message || errorCode[payload.code] || errorCode['default'];
  }

  return undefined;
}

export async function extractErrorMessage(error: any): Promise<string | undefined> {
  const responseMessage = await parseResponseErrorData(error?.response?.data);
  if (responseMessage) {
    return responseMessage;
  }
  return normalizeErrorMessage(error?.message);
}

export const globalHeaders = () => {
  return {
    Authorization: 'Bearer ' + getToken(),
    clientid: import.meta.env.VITE_APP_CLIENT_ID
  };
};

axios.defaults.headers['Content-Type'] = 'application/json;charset=utf-8';
axios.defaults.headers['clientid'] = import.meta.env.VITE_APP_CLIENT_ID;
// 创建 axios 实例
const service = axios.create({
  baseURL: import.meta.env.VITE_APP_BASE_API,
  timeout: 50000,
  transitional: {
    // 超时错误更明确
    clarifyTimeoutError: true
  }
});

// 请求拦截器
service.interceptors.request.use(
  (config: any) => {
    // 对应国际化资源文件后缀
    config.headers['Content-Language'] = getLanguage();

    const isToken = config.headers?.isToken === false;
    // 是否需要防止数据重复提交
    const isRepeatSubmit = config.headers?.repeatSubmit === false;
    // 是否需要加密
    const isEncrypt = String(config.headers.get('isEncrypt')) === 'true';
    const isDecrypt = String(config.headers.get('isDecrypt')) === 'true';
    config.headers.delete('isEncrypt');
    config.headers.delete('isDecrypt');
    const usePacket = import.meta.env.VITE_APP_ENCRYPT === 'true' && (isEncrypt || isDecrypt);
    if (usePacket && config.data instanceof FormData) {
      throw new Error('加密接口仅支持 JSON 请求体，不支持 FormData');
    }

    if (getToken() && !isToken) {
      config.headers['Authorization'] = 'Bearer ' + getToken(); // 让每个请求携带自定义token 请根据实际情况自行修改
    }
    // get请求映射params参数
    if (config.method === 'get' && config.params) {
      let url = config.url + '?' + tansParams(config.params);
      url = url.slice(0, -1);
      config.params = {};
      config.url = url;
    }

    if (!isRepeatSubmit && (config.method === 'post' || config.method === 'put')) {
      const requestObj = {
        url: '',
        data: submitDigest(config.url || '', config.data instanceof FormData ? '' : config.data),
        time: new Date().getTime()
      };
      const sessionObj = cache.session.getJSON('sessionObj');
      if (sessionObj === undefined || sessionObj === null || sessionObj === '') {
        cache.session.setJSON('sessionObj', requestObj);
      } else {
        const s_url = sessionObj.url; // 请求地址
        const s_data = sessionObj.data; // 请求数据
        const s_time = sessionObj.time; // 请求时间
        const interval = 500; // 间隔时间(ms)，小于此时间视为重复提交
        if (s_data === requestObj.data && requestObj.time - s_time < interval && s_url === requestObj.url) {
          const message = '数据正在处理，请勿重复提交';
          console.warn(`[${s_url}]: ` + message);
          return Promise.reject(new Error(message));
        } else {
          cache.session.setJSON('sessionObj', requestObj);
        }
      }
    }
    if (usePacket && ['get', 'post', 'put', 'delete', 'patch'].includes(config.method || '')) {
      const url = new URL(service.getUri(config), window.location.href);
      const base = new URL(config.baseURL || '/', window.location.href).pathname.replace(/\/$/, '');
      if (base && url.pathname !== base && !url.pathname.startsWith(base + '/')) {
        throw new Error('加密请求路径与基础路径不匹配');
      }
      const target = (url.pathname.slice(base.length) || '/') + url.search;
      const data = config.data == null ? '' : typeof config.data === 'string' ? config.data : JSON.stringify(config.data);
      const packet = seal(config.method!, target, data, import.meta.env.VITE_APP_SM2_PUBLIC_KEY, isEncrypt);
      config.headers[encryptHeader] = packet.header;
      if (config.method !== 'get') {
        if (!isEncrypt) config.headers.set('X-Body-Mode', 'plain');
        config.transformRequest = [(value: string) => value];
        config.data = packet.body;
      }
      if (isDecrypt) Object.defineProperty(config, 'openPacket', { value: packet.open, configurable: true });
    }
    if (config.data instanceof FormData) {
      delete config.headers['Content-Type'];
    }
    return config;
  },
  (error: any) => {
    return Promise.reject(error);
  }
);

// 响应拦截器
service.interceptors.response.use(
  (res: any) => {
    unpack(res);
    const code = res.data?.code || HttpStatus.SUCCESS;
    // 获取错误信息
    const msg = res.data?.msg || errorCode[code] || errorCode['default'];
    // 二进制数据则直接返回
    if (res.request.responseType === 'blob' || res.request.responseType === 'arraybuffer') {
      return res.data;
    }
    if (code === 401) {
      // prettier-ignore
      if (!isRelogin.show) {
				isRelogin.show = true;
				ElMessageBox.confirm(
					"登录状态已过期，您可以继续留在该页面，或者重新登录",
					"系统提示",
					{
						confirmButtonText: "重新登录",
						cancelButtonText: "取消",
						type: "warning",
					},
				)
					.then(() => {
						isRelogin.show = false;
						useUserStore()
							.logout()
							.then(() => {
								router.replace({
									path: "/login",
									query: {
										redirect: encodeURIComponent(
											router.currentRoute.value.fullPath || "/",
										),
									},
								});
							});
					})
					.catch(() => {
						isRelogin.show = false;
					});
			}
      return Promise.reject('无效的会话，或者会话已过期，请重新登录。');
    } else if (code === HttpStatus.SERVER_ERROR) {
      if (res.config.showError !== false) ElMessage({ message: msg, type: 'error' });
      return Promise.reject(createHandledError(msg, res.config.showError !== false));
    } else if (code === HttpStatus.WARN) {
      if (res.config.showError !== false) ElMessage({ message: msg, type: 'warning' });
      return Promise.reject(createHandledError(msg, res.config.showError !== false));
    } else if (code !== HttpStatus.SUCCESS) {
      if (res.config.showError !== false) ElNotification.error({ title: msg });
      return Promise.reject(createHandledError(msg, res.config.showError !== false));
    } else {
      return Promise.resolve(res.data);
    }
  },
  async (error: any) => {
    try {
      unpack(error.response ?? { config: error.config });
    } catch {
      // 网关可能返回 HTML 或空响应，继续按原始错误处理。
    }
    const message = (await extractErrorMessage(error)) || errorCode['default'];
    if (error.config?.showError !== false) ElMessage({ message: message, type: 'error', duration: 5 * 1000 });
    error.isHandled = error.config?.showError !== false;
    return Promise.reject(error);
  }
);
// 通用下载方法
export function download(url: string, params: any, fileName: string) {
  downloadLoadingInstance = ElLoading.service({
    text: '正在下载数据，请稍候',
    background: 'rgba(0, 0, 0, 0.7)'
  });
  // prettier-ignore
  return service
		.post(url, params, {
			transformRequest: [
				(params: any) => {
					return tansParams(params);
				},
			],
			headers: { "Content-Type": "application/x-www-form-urlencoded" },
			responseType: "blob",
		})
		.then(async (resp: any) => {
			const isLogin = blobValidate(resp);
			if (isLogin) {
				const blob = new Blob([resp]);
				saveBlob(blob, fileName);
			} else {
				const blob = new Blob([resp]);
				const resText = await blob.text();
				const rspObj = JSON.parse(resText);
				const errMsg =
					errorCode[rspObj.code] || rspObj.msg || errorCode["default"];
				ElMessage.error(errMsg);
			}
			downloadLoadingInstance?.close();
		})
		.catch((r: any) => {
			console.error(r);
			downloadLoadingInstance?.close();
		});
}
// 导出 axios 实例
export default service;
