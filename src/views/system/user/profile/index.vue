<template>
  <div ref="profilePageRef" class="app-container profile-page" :style="{ height: `${profileHeight}px` }">
    <div class="profile-layout">
      <nav class="profile-nav" aria-label="个人中心导航">
        <button
          v-for="item in navigation"
          :key="item.name"
          type="button"
          :class="['nav-item', { 'is-active': activeSection === item.name }]"
          :aria-current="activeSection === item.name ? 'page' : undefined"
          @click="activeSection = item.name"
        >
          <svg-icon :icon-class="item.icon" />
          <span>{{ item.label }}</span>
        </button>
      </nav>

      <main class="profile-content">
        <transition v-if="!['history', 'activity'].includes(activeSection)" name="section-fade" mode="out-in">
          <div
            :key="activeSection"
            class="profile-section"
            :class="{
              'settings-detail': activeSection === 'profile' || activeSection === 'security',
              'table-section': ['applications', 'devices', 'history', 'activity'].includes(activeSection)
            }"
          >
            <el-result
              v-if="(activeSection === 'profile' || activeSection === 'security') && profileError"
              icon="error"
              title="个人资料加载失败"
            >
              <template #extra>
                <el-button data-action="sync" type="primary" :loading="profileLoading" @click="getUser">重试</el-button>
              </template>
            </el-result>
            <el-skeleton
              v-else-if="(activeSection === 'profile' || activeSection === 'security') && !profileLoaded"
              :rows="8"
              animated
            />
            <section v-else-if="activeSection === 'profile'" class="personal-details">
              <div class="avatar-section">
                <user-avatar />
                <h3>{{ state.user.nickName || state.user.userName || '用户' }}</h3>
                <el-button
                  data-action="sync"
                  v-if="avatarError"
                  link
                  type="warning"
                  :loading="avatarLoading"
                  @click="getUser"
                >
                  头像加载失败，重试
                </el-button>
              </div>
              <div class="group-heading">基本信息</div>
              <div class="personal-grid">
                <div class="info-row">
                  <span class="info-label">用户昵称</span>
                  <span class="info-value">{{ state.user.nickName || '未填写' }}</span>
                  <el-button data-action="edit" link type="primary" @click="openEdit('nickName')">修改</el-button>
                </div>
                <div class="info-row">
                  <span class="info-label">性别</span>
                  <span class="info-value">{{ genderLabel }}</span>
                  <el-button data-action="edit" link type="primary" @click="openEdit('gender')">修改</el-button>
                </div>
              </div>
              <div class="group-heading">账号信息</div>
              <div class="personal-grid">
                <div class="info-row">
                  <span class="info-label">账号名</span>
                  <span class="info-value">{{ state.user.userName || '-' }}</span>
                </div>
                <div class="info-row">
                  <span class="info-label">用户 ID</span>
                  <span class="info-value">{{ state.user.userId ?? '-' }}</span>
                </div>
                <div class="info-row">
                  <span class="info-label">所属部门</span>
                  <span class="info-value">{{ state.user.deptName || '未分配' }}</span>
                </div>
                <div class="info-row">
                  <span class="info-label">所属岗位</span>
                  <span class="info-value">{{ state.postGroup || '未分配' }}</span>
                </div>
                <div class="info-row personal-grid__full">
                  <span class="info-label">所属角色</span>
                  <span class="info-value">{{ state.roleGroup || '未分配' }}</span>
                </div>
                <div class="info-row">
                  <span class="info-label">最后登录 IP</span>
                  <span class="info-value">{{ state.user.loginIp || '-' }}</span>
                </div>
                <div class="info-row">
                  <span class="info-label">最后登录时间</span>
                  <span class="info-value">{{ state.user.loginDate || '-' }}</span>
                </div>
                <div class="info-row personal-grid__full">
                  <span class="info-label">创建时间</span>
                  <span class="info-value">{{ state.user.createTime || '-' }}</span>
                </div>
              </div>
            </section>
            <template v-else-if="activeSection === 'security'">
              <div class="group-heading">登录方式</div>
              <div class="info-row">
                <span class="info-label">登录密码</span>
                <span class="info-value">用于账号登录和身份验证</span>
                <el-button data-action="edit" link type="primary" @click="passwordOpen = true">修改密码</el-button>
              </div>
              <div class="group-heading">安全信息</div>
              <div class="info-row">
                <span class="info-label">手机号码</span>
                <span class="info-value">{{ maskedPhone }}</span>
                <div class="info-actions">
                  <el-button
                    :data-action="state.user.phoneNumber ? 'edit' : 'warn'"
                    link
                    type="primary"
                    @click="openEdit('phoneNumber')"
                  >
                    {{ state.user.phoneNumber ? '修改' : '绑定' }}
                  </el-button>
                  <el-button
                    data-action="danger"
                    v-if="state.user.phoneNumber"
                    link
                    type="danger"
                    @click="openEdit('phoneNumber', true)"
                  >
                    解绑
                  </el-button>
                </div>
              </div>
              <div class="info-row">
                <span class="info-label">电子邮箱</span>
                <span class="info-value">{{ maskedEmail }}</span>
                <div class="info-actions">
                  <el-button
                    :data-action="state.user.email ? 'edit' : 'warn'"
                    link
                    type="primary"
                    @click="openEdit('email')"
                  >
                    {{ state.user.email ? '修改' : '绑定' }}
                  </el-button>
                  <el-button
                    data-action="danger"
                    v-if="state.user.email"
                    link
                    type="danger"
                    @click="openEdit('email', true)"
                  >
                    解绑
                  </el-button>
                </div>
              </div>
            </template>
            <template v-else-if="activeSection === 'applications'">
              <el-alert
                v-if="socialError"
                :title="socialError"
                type="warning"
                show-icon
                class="social-error"
                @close="socialError = ''"
              />
              <div v-if="authError" class="load-error" role="alert">
                授权应用加载失败
                <el-button data-action="sync" link type="primary" :loading="authLoading" @click="getAuths">
                  重试
                </el-button>
              </div>
              <third-party
                :auths="state.auths"
                :platforms="state.authPlatforms"
                :loading="authLoading"
                :platforms-loading="platformLoading"
                :bindings-error="authError"
                :platforms-error="platformError"
                @removed="handleAuthRemoved"
                @refreshed="state.auths = $event"
                @retry="getPlatforms"
              />
            </template>
            <template v-else-if="activeSection === 'devices'">
              <div v-if="deviceError" class="load-error" role="alert">
                登录设备加载失败
                <el-button data-action="sync" link type="primary" :loading="deviceLoading" @click="getDevices">
                  重试
                </el-button>
              </div>
              <online-device
                v-loading="deviceLoading"
                :devices="state.devices"
                @removed="handleDeviceRemoved"
                @refreshed="state.devices = $event"
              />
            </template>
          </div>
        </transition>
        <keep-alive>
          <account-log
            v-if="activeSection === 'history' || activeSection === 'activity'"
            :key="activeSection"
            :kind="activeSection === 'history' ? 'login' : 'activity'"
          />
        </keep-alive>
      </main>
    </div>
    <profile-edit-dialog
      v-model="editOpen"
      :field="editField"
      :user="state.user"
      :unbind="unbindContact"
      @saved="getUser"
      @refreshed="applyProfile"
    />
    <reset-pwd v-model="passwordOpen" />
  </div>
</template>

<script setup name="Profile" lang="ts">
import { useElementBounding, useWindowScroll, useWindowSize } from '@vueuse/core';
import type { ProfileSocialVO, UserInfoVO, UserVO } from '@/api/system/user/types';
import { getOnline } from '@/api/monitor/online';
import { getAuthPlatforms } from '@/api/system/social/auth';
import { getUserProfile, getUserSocials } from '@/api/system/user';
import cache from '@/plugins/cache';
import { useUserStore } from '@/store/modules/user';
import { useDict } from '@/utils/dict';
import AccountLog from './accountLog.vue';
import OnlineDevice from './onlineDevice.vue';
import ResetPwd from './resetPwd.vue';
import ThirdParty from './thirdParty.vue';
import UserAvatar from './userAvatar.vue';
import ProfileEditDialog from './userInfo.vue';

const navigation = [
  { name: 'profile', label: '个人资料', icon: 'user' },
  { name: 'security', label: '账号安全', icon: 'lock' },
  { name: 'applications', label: '授权应用', icon: 'link' },
  { name: 'devices', label: '登录设备', icon: 'online' },
  { name: 'history', label: '登录历史', icon: 'logininfo' },
  { name: 'activity', label: '账号动态', icon: 'log' }
];
const route = useRoute();
const activeSection = ref(route.query.section === 'applications' ? 'applications' : 'profile');
const userStore = useUserStore();
const profilePageRef = ref<HTMLElement>();
const { top: profileTop } = useElementBounding(profilePageRef);
const { height: viewportHeight } = useWindowSize();
const { y: scrollY } = useWindowScroll();
// 使用文档坐标，避免外部页面滚动时反复改变面板高度。
const profileHeight = computed(() => Math.max(0, viewportHeight.value - profileTop.value - scrollY.value - 12));
const authLoading = ref(false);
const platformLoading = ref(false);
const deviceLoading = ref(false);
const authError = ref(false);
const platformError = ref(false);
const deviceError = ref(false);
const profileLoading = ref(false);
const profileLoaded = ref(false);
const profileError = ref(false);
const avatarError = ref(false);
const avatarLoading = ref(false);
const socialError = ref(cache.session.get('profileSocialError') || '');
cache.session.remove('profileSocialError');
const editOpen = ref(false);
const unbindContact = ref(false);
const passwordOpen = ref(false);
const editField = ref<'nickName' | 'gender' | 'phoneNumber' | 'email'>('nickName');
const state = reactive<{
  user: Partial<UserVO>;
  roleGroup: string;
  postGroup: string;
  auths: ProfileSocialVO[];
  authPlatforms: string[];
  devices: any[];
}>({
  user: {},
  roleGroup: '',
  postGroup: '',
  auths: [],
  authPlatforms: [],
  devices: []
});
const { sys_user_gender } = toRefs<any>(useDict('sys_user_gender'));
const genderLabel = computed(
  () => sys_user_gender.value?.find((item: any) => item.value === state.user.gender)?.label || '未填写'
);
const maskedPhone = computed(() => {
  const value = state.user.phoneNumber;
  return value ? (value.length > 7 ? `${value.slice(0, 3)}****${value.slice(-4)}` : '****') : '未绑定';
});
const maskedEmail = computed(() => {
  const value = state.user.email;
  if (!value) return '未绑定';
  const at = value.indexOf('@');
  return at > 0 ? `${value.slice(0, Math.min(2, at))}***${value.slice(at)}` : '****';
});
const openEdit = (field: typeof editField.value, unbind = false) => {
  editField.value = field;
  unbindContact.value = unbind;
  editOpen.value = true;
};
let profileRequestVersion = 0;
const applyProfile = (data: UserInfoVO) => {
  const version = ++profileRequestVersion;
  profileLoading.value = false;
  profileError.value = false;
  state.user = data.user;
  state.roleGroup = data.roleGroup;
  state.postGroup = data.postGroup;
  userStore.nickname = data.user.nickName;
  profileLoaded.value = true;
  avatarError.value = false;
  avatarLoading.value = true;
  // 图片下载独立进行，资料已返回即可编辑；旧请求不能覆盖新一轮刷新状态。
  void userStore
    .cacheAvatar(data.user.avatarUrl || '')
    .catch(() => {
      if (version === profileRequestVersion) avatarError.value = true;
    })
    .finally(() => {
      if (version === profileRequestVersion) avatarLoading.value = false;
    });
};
const getUser = async () => {
  const version = ++profileRequestVersion;
  profileLoading.value = true;
  profileError.value = false;
  try {
    const res = await getUserProfile();
    if (version !== profileRequestVersion) return;
    applyProfile(res.data);
  } catch {
    if (version === profileRequestVersion) {
      profileError.value = true;
      avatarLoading.value = false;
    }
  } finally {
    if (version === profileRequestVersion) profileLoading.value = false;
  }
};
const getAuths = async () => {
  if (authLoading.value) return;
  authLoading.value = true;
  authError.value = false;
  try {
    const res = await getUserSocials();
    state.auths = res.data || [];
  } catch {
    authError.value = true;
  } finally {
    authLoading.value = false;
  }
};
const getPlatforms = async () => {
  if (platformLoading.value) return;
  platformLoading.value = true;
  platformError.value = false;
  try {
    const res = await getAuthPlatforms();
    state.authPlatforms = res.data || [];
  } catch {
    platformError.value = true;
  } finally {
    platformLoading.value = false;
  }
};
const getDevices = async () => {
  if (deviceLoading.value) return;
  deviceLoading.value = true;
  deviceError.value = false;
  try {
    const res = await getOnline();
    state.devices = res.data?.rows || [];
  } catch {
    deviceError.value = true;
  } finally {
    deviceLoading.value = false;
  }
};
const handleAuthRemoved = (id: string | number) => {
  state.auths = state.auths.filter(auth => auth.id !== id);
  getAuths();
};
const handleDeviceRemoved = (tokenId: string) => {
  state.devices = state.devices.filter(device => device.tokenId !== tokenId);
  getDevices();
};
const refreshSection = (section: string) => {
  if (section === 'applications') {
    getAuths();
    getPlatforms();
  } else if (section === 'devices') {
    getDevices();
  }
};
watch(activeSection, refreshSection, { immediate: true });
onMounted(getUser);
let activated = false;
onActivated(() => {
  // 首次激活已由 mounted 和标签监听加载，返回缓存页面时再刷新当前列表。
  if (!activated) {
    activated = true;
    return;
  }
  if (!profileLoading.value) getUser();
  refreshSection(activeSection.value);
});
onBeforeUnmount(() => {
  profileRequestVersion++;
});
</script>

<style lang="scss" scoped>
.profile-page {
  box-sizing: border-box;
  padding: 12px;
  overflow: hidden;
}
.profile-layout {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  border: 1px solid var(--app-surface-border);
  border-radius: var(--app-radius-base);
  background: var(--app-surface-bg);
  box-shadow: var(--app-shadow-sm);
}
.profile-nav {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 28px;
  overflow-x: auto;
  padding: 0 28px;
  border-bottom: 1px solid var(--app-surface-border);
}
.nav-item {
  position: relative;
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 7px;
  min-height: 56px;
  padding: 0 2px;
  border: 0;
  background: transparent;
  color: var(--el-text-color-regular);
  font: inherit;
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.2s;
}
.nav-item:hover,
.nav-item.is-active {
  color: var(--el-color-primary);
}
.nav-item.is-active {
  font-weight: 600;
}
.nav-item.is-active::after {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  height: 2px;
  border-radius: 2px 2px 0 0;
  background: var(--el-color-primary);
  content: '';
}
.nav-item:focus-visible {
  outline: 2px solid var(--el-color-primary);
  outline-offset: 2px;
}
.profile-content {
  display: flex;
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  padding: 16px 30px 24px;
}
.profile-section {
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: auto;
}
.profile-section.table-section {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.profile-content :deep(.data-table .device-remove.el-button.is-link) {
  width: auto !important;
  min-width: 28px;
  padding: 0 8px !important;
}
.load-error {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
  margin-bottom: 12px;
  color: var(--el-color-danger);
  font-size: 13px;
}
.social-error {
  flex-shrink: 0;
  margin-bottom: 12px;
}
.settings-detail {
  box-sizing: border-box;
  max-width: 784px;
  padding: 12px 12px 0;
}
.section-fade-enter-active,
.section-fade-leave-active {
  transition: opacity 0.14s ease;
}
.section-fade-enter-from,
.section-fade-leave-to {
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .section-fade-enter-active,
  .section-fade-leave-active {
    transition: none;
  }
}
.avatar-section {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 20px;
}
.avatar-section h3 {
  margin: 0;
  color: var(--app-text-title);
  font-size: 17px;
}
.avatar-section :deep(.user-info-head),
.avatar-section :deep(.user-info-head .img-circle) {
  width: 64px;
  height: 64px;
}
.group-heading {
  margin-top: 26px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--app-surface-border);
  color: var(--app-text-title);
  font-size: 14px;
  font-weight: 600;
}
.profile-section > .group-heading:first-child {
  margin-top: 0;
}
.info-row {
  display: flex;
  align-items: center;
  gap: 18px;
  min-height: 60px;
  border-bottom: 1px solid var(--app-surface-border);
  font-size: 14px;
}
.info-label {
  flex: 0 0 110px;
  color: var(--app-text-muted);
}
.info-value {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
  color: var(--el-text-color-primary);
}
.info-actions {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  gap: 12px;
}
.info-actions :deep(.el-button + .el-button) {
  margin-left: 0;
}
.personal-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 32px;
}
.personal-grid .info-row {
  gap: 12px;
  min-width: 0;
}
.personal-grid .info-label {
  flex-basis: 84px;
}
.personal-grid .el-button {
  flex-shrink: 0;
}
.personal-grid__full {
  grid-column: 1 / -1;
}
.personal-details .group-heading {
  margin-top: 22px;
  padding-bottom: 8px;
}
@media (max-width: 768px) {
  .profile-page {
    padding: 12px;
  }
  .profile-nav {
    gap: 20px;
    padding: 0 18px;
  }
  .nav-item {
    min-height: 50px;
    font-size: 13px;
  }
  .profile-content {
    padding: 16px 18px 24px;
  }
  .info-row {
    gap: 10px;
  }
  .info-label {
    flex-basis: 76px;
  }
  .personal-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
