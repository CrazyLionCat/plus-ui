<template>
  <div class="profile-auth">
    <el-table v-loading="loading" :data="auths" stripe height="100%" class="data-table profile-auth-table">
      <el-table-column label="平台" align="center" width="150" prop="source" show-overflow-tooltip>
        <template #default="{ row }">
          <span class="platform-value" :style="{ color: row.platform.color }">
            <svg-icon v-if="typeof row.platform.icon === 'string'" :icon-class="row.platform.icon" />
            <Icon v-else :icon="row.platform.icon" class="platform-icon" aria-hidden="true" />
            <span class="platform-label">{{ row.platform.label }}</span>
          </span>
        </template>
      </el-table-column>
      <el-table-column label="头像" width="64" align="center">
        <template #default="{ row }">
          <el-avatar class="account-avatar" :size="32" :src="row.avatar || undefined">
            <el-icon><User /></el-icon>
          </el-avatar>
        </template>
      </el-table-column>
      <el-table-column label="昵称" align="center" prop="nickName" min-width="140" show-overflow-tooltip>
        <template #default="{ row }">
          {{ row.nickName || '—' }}
        </template>
      </el-table-column>
      <el-table-column label="账号" align="center" prop="userName" min-width="160" show-overflow-tooltip>
        <template #default="{ row }">
          {{ row.userName || '—' }}
        </template>
      </el-table-column>
      <el-table-column label="邮箱" align="center" min-width="200" prop="maskedEmail" show-overflow-tooltip />
      <el-table-column label="绑定时间" align="center" width="180" prop="createTime" show-overflow-tooltip />
      <el-table-column label="操作" fixed="right" align="center" width="144" class-name="table-actions">
        <template #default="{ row }">
          <div class="table-action-buttons is-text">
            <div class="account-actions">
              <el-button
                data-action="warn"
                v-if="getConfiguredSource(row.source)"
                class="account-action"
                link
                type="warning"
                :loading="authorizingSource === getConfiguredSource(row.source)"
                :disabled="actionsDisabled"
                @click="replaceAuth(row.source)"
              >
                更换
              </el-button>
              <el-button
                data-action="danger"
                class="account-action"
                link
                type="danger"
                :loading="removingId === row.id"
                :disabled="actionsDisabled"
                @click="unlockAuth(row.id, row.source)"
              >
                解绑
              </el-button>
            </div>
          </div>
        </template>
      </el-table-column>
    </el-table>

    <div v-loading="platformsLoading" class="provider-section">
      <div class="provider-heading">
        <h4 class="provider-desc">可绑定的第三方应用</h4>
        <el-button
          data-action="view"
          v-if="availablePlatforms.length > collapsedCount"
          link
          type="primary"
          :aria-expanded="platformsExpanded"
          aria-controls="profile-platform-list"
          @click="platformsExpanded = !platformsExpanded"
        >
          {{ platformsExpanded ? '收起' : '更多' }}
        </el-button>
      </div>
      <div v-if="platformsError" class="provider-error" role="alert">
        可用授权平台加载失败
        <el-button data-action="sync" link type="primary" :loading="platformsLoading" @click="emit('retry')">
          重试
        </el-button>
      </div>
      <el-empty
        v-else-if="!platformsLoading && !availablePlatforms.length"
        description="暂无可用授权平台"
        :image-size="64"
      />
      <div
        id="profile-platform-list"
        ref="platformListRef"
        class="user-bind"
        :class="{ 'is-expanded': platformsExpanded }"
      >
        <button
          v-for="platform in visiblePlatforms"
          :key="platform.source"
          type="button"
          class="third-app"
          :class="{ 'is-bound': platform.bound }"
          :disabled="platform.bound || actionsDisabled"
          :title="platform.bound ? `${platform.label}已绑定` : `绑定${platform.label}账号`"
          @click="authUrl(platform.source)"
        >
          <div class="third-app__icon" :style="{ color: platform.color }">
            <svg-icon v-if="typeof platform.icon === 'string'" :icon-class="platform.icon" />
            <Icon v-else :icon="platform.icon" class="platform-icon" aria-hidden="true" />
          </div>
          <span class="app-name">{{ platform.label }}</span>
          <span v-if="platform.bound" class="app-status">已绑定</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import gitlab from '@iconify-icons/logos/gitlab-icon';
import alipay from '@iconify-icons/simple-icons/alipay';
import baidu from '@iconify-icons/simple-icons/baidu';
import csdn from '@iconify-icons/simple-icons/csdn';
import gitea from '@iconify-icons/simple-icons/gitea';
import weibo from '@iconify-icons/simple-icons/sinaweibo';
import { Icon, type IconifyIcon } from '@iconify/vue';
import { useElementSize } from '@vueuse/core';
import type { ProfileSocialVO } from '@/api/system/user/types';
import { authUnlock, authRouterUrl } from '@/api/system/social/auth';
import { getUserSocials } from '@/api/system/user';
import modal from '@/plugins/modal';
import { extractErrorMessage, isHandledRequestError } from '@/utils/request';

const props = defineProps<{
  auths: ProfileSocialVO[];
  platforms: string[];
  loading: boolean;
  platformsLoading: boolean;
  bindingsError: boolean;
  platformsError: boolean;
}>();
const emit = defineEmits<{
  removed: [id: string | number];
  refreshed: [data: ProfileSocialVO[]];
  retry: [];
}>();
const removingId = ref<string | number | null>(null);
const authorizingSource = ref<string | null>(null);
const platformsExpanded = ref(false);
const platformListRef = ref<HTMLElement>();
const { width: platformListWidth } = useElementSize(platformListRef);
const collapsedCount = computed(() => Math.max(1, Math.floor((platformListWidth.value + 10) / 118)));
const actionsDisabled = computed(
  () => props.loading || props.bindingsError || removingId.value !== null || authorizingSource.value !== null
);
const platformMeta: Record<string, { label: string; icon: string | IconifyIcon; color?: string }> = {
  WECHAT: { label: '微信', icon: 'wechat', color: '#07c160' },
  WECHAT_OPEN: { label: '微信开放平台', icon: 'wechat', color: '#07c160' },
  WECHAT_MP: { label: '微信公众号', icon: 'wechat', color: '#07c160' },
  WECHAT_ENTERPRISE: { label: '企业微信', icon: 'wechat', color: '#2684ff' },
  MAXKEY: { label: 'MaxKey', icon: 'maxkey' },
  TOPIAM: { label: 'TopIam', icon: 'topiam' },
  GITEE: { label: 'Gitee', icon: 'gitee', color: '#c71d23' },
  GITHUB: { label: 'GitHub', icon: 'github' },
  QQ: { label: 'QQ', icon: 'qq', color: '#12b7f5' },
  WEIBO: { label: '微博', icon: weibo, color: '#e6162d' },
  DINGTALK: { label: '钉钉', icon: 'dingtalk', color: '#0089ff' },
  BAIDU: { label: '百度', icon: baidu, color: '#2932e1' },
  CSDN: { label: 'CSDN', icon: csdn, color: '#fc5531' },
  CODING: { label: 'CODING', icon: 'coding' },
  OSCHINA: { label: '开源中国', icon: 'oschina', color: '#21b351' },
  ALIPAY_WALLET: { label: '支付宝', icon: alipay, color: '#1677ff' },
  GITLAB: { label: 'GitLab', icon: gitlab },
  GITEA: { label: 'Gitea', icon: gitea, color: '#609926' }
};
const availablePlatforms = computed(() =>
  props.platforms.map(source => {
    const platform = platformMeta[source.toUpperCase()];
    const bound = props.auths.some(auth => auth.source.toUpperCase() === source.toUpperCase());
    return { source, label: platform?.label || source, icon: platform?.icon || 'link', color: platform?.color, bound };
  })
);
const visiblePlatforms = computed(() =>
  platformsExpanded.value ? availablePlatforms.value : availablePlatforms.value.slice(0, collapsedCount.value)
);
const getConfiguredSource = (source: string) =>
  props.platforms.find(platform => platform.toUpperCase() === source.toUpperCase());
const auths = computed(() =>
  props.auths.map(auth => {
    const at = auth.email?.indexOf('@') ?? -1;
    return {
      ...auth,
      platform: platformMeta[auth.source?.toUpperCase() || ''] || { label: auth.source || '—', icon: 'link' },
      maskedEmail: !auth.email
        ? '—'
        : at > 0
          ? `${auth.email.slice(0, Math.min(2, at))}***${auth.email.slice(at)}`
          : '***'
    };
  })
);

const unlockAuth = async (id: string | number, source: string) => {
  if (actionsDisabled.value) return;
  removingId.value = id;
  try {
    await modal.confirm('您确定要解除"' + (platformMeta[source.toUpperCase()]?.label || source) + '"的账号绑定吗？');
    let refreshed = false;
    try {
      await authUnlock(id, false);
    } catch (error) {
      const current = await getUserSocials(false).catch(() => null);
      if (current?.data) {
        emit('refreshed', current.data);
        refreshed = true;
      }
      if (!current?.data || current.data.some(item => String(item.id) === String(id))) {
        if (!isHandledRequestError(error)) {
          modal.msgError(
            current?.data
              ? (await extractErrorMessage(error)) || '解绑失败，请重试'
              : '暂时无法确认解绑结果，请重新进入授权应用查看'
          );
        }
        return;
      }
    }
    modal.msgSuccess('解绑成功');
    if (!refreshed) emit('removed', id);
  } catch {
    // 取消操作保持列表；请求失败由统一请求拦截器提示。
  } finally {
    removingId.value = null;
  }
};

/** 显式确认更换账号，授权完成前保留原绑定。 */
const replaceAuth = async (currentSource: string) => {
  const source = getConfiguredSource(currentSource);
  if (!source || actionsDisabled.value) return;
  authorizingSource.value = source;
  try {
    const label = platformMeta[currentSource.toUpperCase()]?.label || currentSource;
    await modal.confirm(`更换${label}账号后，原账号将不能用于登录。请在授权页面选择新的账号，是否继续？`);
    await redirectToAuth(source);
  } catch {
    // 取消或授权地址获取失败时保留原绑定，请求错误由统一拦截器提示。
  } finally {
    authorizingSource.value = null;
  }
};

const redirectToAuth = async (source: string) => {
  const res = await authRouterUrl(source);
  window.location.href = res.data;
};

const authUrl = async (source: string) => {
  if (actionsDisabled.value || props.auths.some(auth => auth.source.toUpperCase() === source.toUpperCase())) return;
  authorizingSource.value = source;
  try {
    await redirectToAuth(source);
  } catch {
    // 请求错误由统一拦截器提示。
  } finally {
    authorizingSource.value = null;
  }
};
</script>

<style lang="scss" scoped>
.profile-auth {
  display: flex;
  flex-direction: column;
  gap: 18px;
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

.profile-auth-table {
  width: 100%;
  flex: 1;
  min-height: 100px;
}

.platform-value {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: 100%;
  vertical-align: middle;
}
.platform-icon {
  width: 1em;
  height: 1em;
  flex-shrink: 0;
}
.platform-label {
  color: var(--el-text-color-regular);
}
.account-avatar {
  vertical-align: middle;
}
.account-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}
.profile-auth-table :deep(.account-action.el-button.is-link) {
  width: auto !important;
  min-width: auto !important;
  padding: 0 4px !important;
}
.account-actions :deep(.el-button + .el-button) {
  margin-left: 0;
}

.provider-section {
  display: flex;
  flex-direction: column;
  gap: 14px;
  flex-shrink: 0;
  padding-top: 16px;
  border-top: 1px solid var(--app-surface-border);
  max-height: max(0px, calc(100% - 118px));
  min-height: 0;
  overflow: hidden;
}
.provider-heading {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.provider-error {
  display: flex;
  align-items: center;
  gap: 12px;
  color: var(--el-color-danger);
  font-size: 13px;
}

.user-bind .third-app {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 108px;
  padding: 12px 10px;
  border: 1px solid var(--app-surface-border);
  border-radius: 12px;
  background: var(--app-elevated-soft-bg);
  transition:
    transform 0.2s ease,
    border-color 0.2s ease,
    box-shadow 0.2s ease;
}

.user-bind {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(96px, 108px));
  gap: 10px;
  justify-content: start;
  overflow-x: hidden;
  overflow-y: auto;
  min-height: 0;
  flex-shrink: 1;
}
.user-bind.is-expanded {
  max-height: min(36vh, 344px);
  overflow-y: auto;
}

.third-app:not(:disabled):hover {
  transform: translateY(-1px);
  border-color: rgba(53, 109, 255, 0.3);
  box-shadow: var(--app-shadow-sm);
}

.third-app__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: rgba(53, 109, 255, 0.08);
  font-size: 18px;
}

.third-app {
  text-decoration: none;
  cursor: pointer;
  color: inherit;
  font: inherit;
}
.third-app:disabled {
  cursor: not-allowed;
}
.third-app.is-bound {
  border-color: var(--el-color-success-light-5);
}
.third-app:disabled:not(.is-bound) {
  opacity: 0.6;
}
.app-status {
  color: var(--el-color-success);
  font-size: 12px;
  line-height: 1;
}

.provider-desc {
  margin: 0;
  font-size: 16px;
}

.app-name {
  font-weight: 600;
  font-size: 13px;
  line-height: 1.2;
  text-align: center;
  word-break: break-word;
}

html.dark {
  .user-bind .third-app {
    background: rgba(15, 23, 42, 0.64);
  }
}
</style>
