<template>
  <div class="navbar" :class="'nav' + navType">
    <div class="navbar-left">
      <div v-if="navType !== NavTypeEnum.TOP" class="hamburger-shell">
        <hamburger
          id="hamburger-container"
          :is-active="appStore.sidebar.opened"
          class="hamburger-container"
          @toggle-click="toggleSideBar"
        />
      </div>
      <router-link v-else-if="showLogo" to="/" class="navtop-logo">
        <img :src="appLogo" class="navtop-logo-icon" alt="logo" />
        <span class="navtop-logo-title">{{ appTitle }}</span>
      </router-link>

      <div class="nav-context">
        <breadcrumb v-if="navType == NavTypeEnum.LEFT" id="breadcrumb-container" class="breadcrumb-container" />
        <top-nav v-if="navType == NavTypeEnum.MIX" id="topmenu-container" class="topmenu-container" />

        <template v-if="navType == NavTypeEnum.TOP">
          <top-bar id="topbar-container" class="topbar-container" />
        </template>
      </div>
    </div>
    <div class="right-menu flex align-center">
      <search-menu ref="searchMenuRef" />
      <navbar-tools
        v-model:visible="toolsVisible"
        :show-settings="settingsStore.showSettings"
        @search="openSearchMenu"
        @settings="setLayout"
      />
      <el-tooltip
        :content="messageLabel"
        effect="dark"
        placement="bottom"
        :show-after="300"
        :hide-after="0"
        :disabled="messagePopoverVisible || messageDialogVisible"
      >
        <div>
          <el-popover
            v-model:visible="messagePopoverVisible"
            placement="bottom-end"
            :popper-options="{ modifiers: [{ name: 'preventOverflow', options: { padding: 16 } }] }"
            trigger="click"
            transition="el-zoom-in-top"
            :width="300"
            :persistent="false"
            :hide-after="0"
          >
            <template #reference>
              <el-badge
                class="message-badge"
                :value="noticeStore.unreadCount.value"
                :hidden="noticeStore.unreadCount.value === 0"
                :max="99"
              >
                <button
                  ref="messageTriggerRef"
                  type="button"
                  class="right-menu-item hover-effect message-trigger"
                  :class="{ 'has-unread': noticeStore.unreadCount.value > 0 }"
                  :aria-label="messageLabel"
                  :aria-expanded="messagePopoverVisible"
                  @mouseenter="messageHovered = true"
                  @mouseleave="messageHovered = false"
                  @focus="messageFocused = true"
                  @blur="messageFocused = false"
                >
                  <svg-icon
                    icon-class="message"
                    :class="{ 'is-reminding': messageReminding, 'is-new-message': newMessageReminder }"
                  />
                </button>
              </el-badge>
            </template>
            <notice
              v-model:active-tab="messageActiveTab"
              @expand="openExpandedMessages"
              @navigate="messagePopoverVisible = false"
            />
          </el-popover>
        </div>
      </el-tooltip>
      <el-dialog
        v-model="messageDialogVisible"
        class="message-box-dialog"
        title="消息盒子"
        width="min(760px, 94vw)"
        :fullscreen="appStore.device === 'mobile'"
        append-to-body
        destroy-on-close
      >
        <template #header>
          <span class="message-dialog-title">消息盒子</span>
        </template>
        <notice v-model:active-tab="messageActiveTab" expanded @navigate="messageDialogVisible = false" />
      </el-dialog>
      <div class="avatar-container">
        <el-dropdown
          ref="accountDropdownRef"
          class="avatar-dropdown"
          :trigger="canHover ? 'hover' : 'click'"
          :trigger-keys="[]"
          :show-timeout="600"
          :hide-timeout="800"
          placement="bottom-end"
          :popper-options="{ modifiers: [{ name: 'preventOverflow', options: { padding: 16 } }] }"
          popper-class="account-menu-popper"
          @visible-change="accountMenuVisible = $event"
          @command="handleCommand"
        >
          <button
            ref="avatarTriggerRef"
            type="button"
            class="avatar-wrapper"
            :class="{ 'is-open': accountMenuVisible }"
            :aria-label="`${displayName}，账号菜单`"
            :aria-expanded="accountMenuVisible"
            aria-haspopup="menu"
            @click="openAccountMenu"
            @keydown="handleAccountMenuKeydown"
          >
            <img :src="userStore.avatar" class="user-avatar" alt="" />
          </button>
          <template #dropdown>
            <el-dropdown-menu>
              <li class="account-menu-identity" role="presentation">
                <img :src="userStore.avatar" class="account-menu-avatar" alt="" />
                <div class="account-menu-info">
                  <span class="account-menu-name" :title="displayName">{{ displayName }}</span>
                  <span class="account-menu-login" :title="userStore.name">{{ userStore.name }}</span>
                </div>
              </li>
              <el-dropdown-item command="profile" :icon="User">
                <span class="account-menu-label">{{ $t('navbar.personalCenter') }}</span>
                <el-icon class="account-menu-arrow"><ArrowRight /></el-icon>
              </el-dropdown-item>
              <el-dropdown-item command="logout" :icon="SwitchButton" class="account-menu-logout">
                <span>{{ $t('navbar.logout') }}</span>
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
        <el-tooltip
          :content="displayName"
          placement="bottom"
          :show-after="300"
          :hide-after="0"
          :disabled="canHover || accountMenuVisible"
          virtual-triggering
          :virtual-ref="avatarTriggerRef"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ElMessageBoxOptions, DropdownInstance } from 'element-plus';
import { User, SwitchButton, ArrowRight } from '@element-plus/icons-vue';
import { onClickOutside, useDocumentVisibility, useEventListener, useMediaQuery, useTimeoutFn } from '@vueuse/core';
import appLogo from '@/assets/logo/logo.png';
import { NavTypeEnum } from '@/enums/NavTypeEnum';
import tab from '@/plugins/tab';
import router from '@/router';
import { useAppStore } from '@/store/modules/app';
import { useNoticeStore } from '@/store/modules/notice';
import { useSettingsStore } from '@/store/modules/settings';
import { useUserStore } from '@/store/modules/user';
import NavbarTools from './NavbarTools.vue';
import notice from './notice/index.vue';
import TopBar from './TopBar/index.vue';
import SearchMenu from './TopBar/search.vue';

const appStore = useAppStore();
const userStore = useUserStore();
const settingsStore = useSettingsStore();
const noticeStore = storeToRefs(useNoticeStore());
const messageActiveTab = ref('system');
const messagePopoverVisible = ref(false);
const messageDialogVisible = ref(false);
const accountMenuVisible = ref(false);
const toolsVisible = ref(false);
const accountDropdownRef = ref<DropdownInstance>();
const canHover = useMediaQuery('(hover: hover) and (pointer: fine)');
const avatarTriggerRef = ref<HTMLElement>();
const messageTriggerRef = ref<HTMLElement>();

// hover 模式不会自动处理外部点击；关闭入口和卡片之外的点击也应取消待展开计时。
onClickOutside(
  avatarTriggerRef,
  () => {
    accountDropdownRef.value?.popperRef?.onClose(undefined, 0);
  },
  { ignore: ['.account-menu-popper'] }
);

useEventListener(document, 'keydown', event => {
  if (event.key !== 'Escape' || event.defaultPrevented || messageDialogVisible.value) return;
  if (messagePopoverVisible.value) {
    messagePopoverVisible.value = false;
    messageTriggerRef.value?.focus();
    event.preventDefault();
  } else if (accountMenuVisible.value) {
    accountDropdownRef.value?.popperRef?.onClose(undefined, 0);
    avatarTriggerRef.value?.focus();
    event.preventDefault();
  }
});
const messageHovered = ref(false);
const messageFocused = ref(false);
const messageReminding = ref(false);
const newMessageReminder = ref(false);
const reminderDuration = ref(400);
const documentVisibility = useDocumentVisibility();
const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
const canRemindMessage = computed(
  () =>
    noticeStore.unreadCount.value > 0 &&
    documentVisibility.value === 'visible' &&
    settingsStore.messageMotion !== 'off' &&
    !reducedMotion.value &&
    !messageHovered.value &&
    !messageFocused.value &&
    !messagePopoverVisible.value &&
    !messageDialogVisible.value
);
let lastMessageReminder = 0;
const reminderInterval = computed(() => (settingsStore.messageMotion === 'strong' ? 5_000 : 8_000));
const reminderEnd = useTimeoutFn(
  () => {
    messageReminding.value = false;
  },
  reminderDuration,
  { immediate: false }
);
const reminderTimer = useTimeoutFn(() => remindMessage(false), reminderInterval, { immediate: false });
const newMessageTimer = useTimeoutFn(() => remindMessage(true), 250, { immediate: false });

function remindMessage(isNewMessage: boolean) {
  if (!canRemindMessage.value || messageReminding.value) return;
  newMessageReminder.value = isNewMessage || settingsStore.messageMotion === 'strong';
  reminderDuration.value = newMessageReminder.value ? 600 : 400;
  messageReminding.value = true;
  lastMessageReminder = Date.now();
  reminderEnd.start();
  reminderTimer.start();
}

watch(
  [canRemindMessage, reminderInterval],
  ([allowed]) => {
    reminderTimer.stop();
    newMessageTimer.stop();
    reminderEnd.stop();
    messageReminding.value = false;
    if (allowed) {
      reminderTimer.start();
    }
  },
  { immediate: true, flush: 'sync' }
);

// 合并一批新消息，并限制提醒频率；持续推送不会反复重启动画。
watch(
  () => noticeStore.unreadCount.value,
  (count, previous) => {
    if (
      count > previous &&
      canRemindMessage.value &&
      !newMessageTimer.isPending.value &&
      Date.now() - lastMessageReminder >= reminderInterval.value
    ) {
      newMessageTimer.start();
    }
  }
);

const openAccountMenu = (event: MouseEvent) => {
  // hover 与 click 混用会绕过 Dropdown 的悬停延迟，点击单独指定零延迟。
  if (canHover.value) accountDropdownRef.value?.popperRef?.onOpen(event, 0);
};

const handleAccountMenuKeydown = (event: KeyboardEvent) => {
  if (!['Enter', ' ', 'ArrowDown'].includes(event.key)) return;
  event.preventDefault();
  event.stopPropagation();
  accountDropdownRef.value?.popperRef?.onOpen(event, 0);
};

watch(
  () => router.currentRoute.value.fullPath,
  () => {
    toolsVisible.value = false;
    messagePopoverVisible.value = false;
    messageDialogVisible.value = false;
    accountDropdownRef.value?.popperRef?.onClose(undefined, 0);
  }
);

// 顶栏一次只展示一个面板，避免鼠标经过头像时与工具或消息面板重叠。
watch(toolsVisible, visible => {
  if (visible) {
    messagePopoverVisible.value = false;
    accountDropdownRef.value?.popperRef?.onClose(undefined, 0);
  }
});
watch(messagePopoverVisible, visible => {
  if (visible) {
    toolsVisible.value = false;
    accountDropdownRef.value?.popperRef?.onClose(undefined, 0);
  }
});
watch(accountMenuVisible, visible => {
  if (visible) {
    toolsVisible.value = false;
    messagePopoverVisible.value = false;
  }
});
const messageLabel = computed(() => {
  const count = noticeStore.unreadCount.value;
  return count > 0 ? `${count} 条未读消息` : '消息盒子，暂无未读消息';
});

const openExpandedMessages = () => {
  messagePopoverVisible.value = false;
  messageDialogVisible.value = true;
};

const navType = computed(() => settingsStore.navType);
const showLogo = computed(() => settingsStore.sidebarLogo);
const appTitle = import.meta.env.VITE_APP_LOGO_TITLE;
const displayName = computed(() => userStore.nickname || '管理员');

// 搜索菜单
const searchMenuRef = ref<InstanceType<typeof SearchMenu>>();

const openSearchMenu = () => {
  searchMenuRef.value?.openSearch();
};

const toggleSideBar = () => {
  appStore.toggleSideBar(false);
};

const logout = async () => {
  await ElMessageBox.confirm('确定注销并退出系统吗？', '提示', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    type: 'warning'
  } as ElMessageBoxOptions);
  userStore.logout().then(() => {
    router.replace({
      path: '/login',
      query: {
        redirect: encodeURIComponent(router.currentRoute.value.fullPath || '/')
      }
    });
    tab.closeAllPage();
  });
};

const emits = defineEmits(['setLayout']);
const setLayout = () => {
  emits('setLayout');
};
// 定义Command方法对象 通过key直接调用方法
const commandMap: { [key: string]: any } = {
  profile: () => router.push('/user/profile'),
  logout
};
const handleCommand = (command: string) => {
  // 判断是否存在该方法
  if (commandMap[command]) {
    commandMap[command]();
  }
};
</script>

<style lang="scss" scoped>
.navbar.navtop {
  .nav-context {
    flex: 1;
  }

  .navtop-logo {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
    margin: 0 12px 0 8px;
    color: var(--app-text-title);
    text-decoration: none;
    transition: opacity 0.2s ease;

    &:hover {
      opacity: 0.82;
    }
  }

  .navtop-logo-icon {
    width: 30px;
    height: 30px;
    border-radius: 9px;
  }

  .navtop-logo-title {
    font-size: 15px;
    font-weight: 600;
    letter-spacing: 0.02em;
    line-height: 1;
    white-space: nowrap;
  }

  // 菜单根元素自带 flex / 透明背景等样式，这里只需覆盖通用间距
  .topbar-container {
    margin-left: 0;
  }
}

:deep(.el-select .el-input__wrapper) {
  height: 30px;
}

:deep(.message-badge > .el-badge__content.is-fixed) {
  top: -2px;
  right: auto;
  left: 24px;
  min-width: 20px;
  height: 20px;
  line-height: 16px;
  padding: 0 5px;
  font-size: 11px;
  font-weight: 600;
  border: 2px solid var(--app-navbar-bg);
  box-sizing: border-box;
  transform: none;
}

:deep(.el-badge) {
  display: inline-flex;
  align-items: center;
}

// 角标脱离文档流，预留 99+ 的宽度，避免数字延伸到头像区域。
:deep(.message-badge) {
  padding-right: 16px;
}

:deep(.el-dropdown) {
  outline: none;
}

.message-dialog-title {
  font-size: 14px;
  font-weight: 600;
  line-height: 22px;
  color: var(--el-text-color-primary);
}

.flex {
  display: flex;
}

.align-center {
  align-items: center;
}

.navbar {
  min-height: var(--app-navbar-height);
  overflow: hidden;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 8px;
  box-sizing: border-box;

  .navbar-left {
    display: flex;
    align-items: center;
    min-width: 0;
    gap: 10px;
    flex: 1;
  }

  .hamburger-shell {
    width: 36px;
    height: 36px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 12px;
    background: transparent;
    color: var(--app-text-muted);
    flex-shrink: 0;
    border: none;

    &:hover {
      background: var(--app-accent-soft);
      color: var(--app-accent-strong);
    }
  }

  .hamburger-container {
    line-height: 32px;
    height: 100%;
    cursor: pointer;
    transition: background 0.3s;
    -webkit-tap-highlight-color: transparent;
    display: flex;
    align-items: center;
    flex-shrink: 0;
    justify-content: center;

    &:hover {
      background: transparent;
    }
  }

  .nav-context {
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 0;
  }

  .breadcrumb-container {
    flex-shrink: 0;
  }

  .topmenu-container {
    position: static;
    min-width: 0;
  }

  .topbar-container {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    overflow: hidden;
    margin-left: 8px;
  }

  .right-menu {
    --navbar-control-size: 40px;
    --navbar-control-icon-size: 22px;
    --navbar-tools-icon-size: 20px;
    --navbar-avatar-size: 36px;
    height: 100%;
    line-height: 1;
    display: flex;
    align-items: center;
    gap: 16px;
    margin-left: auto;
    flex-wrap: nowrap;

    &:focus {
      outline: none;
    }

    > * {
      flex-shrink: 0;
    }

    .right-menu-item {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 36px;
      height: 36px;
      font-size: 16px;
      color: var(--app-text-muted);
      border-radius: 12px;
      vertical-align: text-bottom;
      background: transparent;
      border: 1px solid transparent;
      flex-shrink: 0;

      :deep(.svg-icon),
      :deep(svg),
      :deep(.el-icon) {
        width: 16px;
        height: 16px;
        font-size: 16px;
        display: block;
      }

      &.hover-effect {
        cursor: pointer;
        transition:
          background 0.3s,
          color 0.3s;

        &:hover {
          background: var(--app-accent-soft);
          color: var(--app-accent-strong);
          border-color: rgba(64, 158, 255, 0.16);
        }
      }
    }

    .message-trigger {
      display: inline-flex;
      width: var(--navbar-control-size);
      height: var(--navbar-control-size);
      padding: 0;
      cursor: pointer;

      :deep(.svg-icon) {
        width: var(--navbar-control-icon-size);
        height: var(--navbar-control-icon-size);
      }

      :deep(.svg-icon.is-reminding) {
        animation: message-reminder-hop 0.4s ease-in-out;
      }

      :deep(.svg-icon.is-reminding.is-new-message) {
        animation: message-new-reminder-hop 0.6s ease-in-out;
      }

      &.has-unread,
      &[aria-expanded='true'],
      &:focus-visible {
        color: var(--app-accent-strong);
        background: var(--app-accent-soft);
      }
    }

    .avatar-container {
      margin-left: 0;
      margin-right: 12px;
      flex-shrink: 0;

      .avatar-dropdown {
        display: block;
        width: auto;
        height: auto;
        border: none;
        background: transparent;
      }

      .avatar-wrapper {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        width: var(--navbar-control-size);
        height: var(--navbar-control-size);
        padding: 2px;
        border-radius: 50%;
        background: transparent;
        border: none;
        min-width: 0;
        cursor: pointer;
        transition:
          background-color 0.2s,
          box-shadow 0.2s;

        &:hover {
          background: var(--app-accent-soft);
        }

        &.is-open,
        &:focus-visible {
          box-shadow: 0 0 0 2px var(--el-color-primary-light-5);
          outline: none;
        }

        .user-avatar {
          cursor: pointer;
          width: var(--navbar-avatar-size);
          height: var(--navbar-avatar-size);
          border-radius: 50%;
          object-fit: cover;
          box-shadow: none;
        }
      }
    }

    .message-trigger,
    .avatar-wrapper,
    :deep(.navbar-tools-trigger) {
      transition:
        transform 0.18s ease,
        background-color 0.18s ease,
        color 0.18s ease,
        box-shadow 0.18s ease;

      @media (hover: hover) and (pointer: fine) {
        &:hover {
          transform: translateY(-2px) scale(1.06);
          background: var(--app-accent-soft);
          box-shadow: 0 3px 10px var(--app-accent-soft);
        }
      }

      &:active {
        transform: scale(0.92);
        box-shadow: none;
      }

      @media (prefers-reduced-motion: reduce) {
        transition: none;

        &:hover,
        &:active {
          transform: none;
        }
      }
    }
  }
}

@keyframes message-reminder-hop {
  0%,
  100% {
    transform: translateY(0);
  }
  45% {
    transform: translateY(-3px);
  }
}

@keyframes message-new-reminder-hop {
  0%,
  45%,
  100% {
    transform: translateY(0);
  }
  22% {
    transform: translateY(-3px);
  }
  70% {
    transform: translateY(-2px);
  }
}

@media (max-width: 768px) {
  .navbar .right-menu {
    --navbar-control-size: 40px;
    --navbar-control-icon-size: 22px;
    --navbar-avatar-size: 36px;
    gap: 12px;

    .avatar-container {
      margin-right: 4px;
    }
  }
}
</style>

<style lang="scss">
.account-menu-popper.el-popper {
  padding: 8px;
  width: 232px;

  .el-dropdown-menu {
    padding: 0;
    border: 0;
    box-shadow: none;
  }

  .account-menu-identity {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 8px 14px;
    margin-bottom: 6px;
    border-bottom: 1px solid var(--app-surface-border);
    line-height: 1.5;
  }

  .account-menu-avatar {
    flex-shrink: 0;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    object-fit: cover;
  }

  .account-menu-info {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .account-menu-name,
  .account-menu-login {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .account-menu-name {
    font-size: 14px;
    font-weight: 600;
    color: var(--app-text-title);
  }

  .account-menu-login {
    font-size: 12px;
    color: var(--app-text-muted);
  }

  .el-dropdown-menu__item {
    display: flex;
    align-items: center;
    min-height: 40px;
    margin: 2px 0;
    padding: 0 10px;
    font-size: 14px;
    line-height: 40px;

    > .el-icon {
      flex-shrink: 0;
      margin-right: 10px;
      font-size: 16px;
    }
  }

  .account-menu-label {
    flex: 1;
  }

  .el-icon.account-menu-arrow {
    margin-right: 0;
    font-size: 12px;
    color: var(--app-text-muted);
  }

  .account-menu-logout {
    color: var(--el-color-danger);

    &:hover,
    &:focus {
      color: var(--el-color-danger);
      background: var(--el-color-danger-light-9);
    }
  }
}
</style>
