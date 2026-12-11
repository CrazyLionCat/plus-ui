<template>
  <el-drawer
    v-model="showSettings"
    class="settings-drawer"
    :with-header="false"
    direction="rtl"
    size="300px"
    close-on-click-modal
  >
    <h3 class="drawer-title">菜单导航设置</h3>
    <div class="nav-wrap">
      <el-tooltip content="左侧菜单" placement="bottom">
        <div
          class="item left"
          @click="handleNavType(NavTypeEnum.LEFT)"
          :style="{ '--theme': theme }"
          :class="{ activeItem: navType == NavTypeEnum.LEFT }"
        >
          <b></b>
          <b></b>
        </div>
      </el-tooltip>

      <el-tooltip content="混合菜单" placement="bottom">
        <div
          class="item mix"
          @click="handleNavType(NavTypeEnum.MIX)"
          :style="{ '--theme': theme }"
          :class="{ activeItem: navType == NavTypeEnum.MIX }"
        >
          <b></b>
          <b></b>
        </div>
      </el-tooltip>
      <el-tooltip content="顶部菜单" placement="bottom">
        <div
          class="item top"
          @click="handleNavType(NavTypeEnum.TOP)"
          :style="{ '--theme': theme }"
          :class="{ activeItem: navType == NavTypeEnum.TOP }"
        >
          <b></b>
          <b></b>
        </div>
      </el-tooltip>
    </div>

    <h3 class="drawer-title">主题风格设置</h3>

    <div class="setting-drawer-block-checbox">
      <div class="setting-drawer-block-checbox-item" @click="handleTheme(SideThemeEnum.DARK)">
        <img src="@/assets/images/dark.svg" alt="dark" />
        <div v-if="sideTheme === 'theme-dark'" class="setting-drawer-block-checbox-selectIcon" style="display: block">
          <i aria-label="图标: check" class="anticon anticon-check">
            <svg
              viewBox="64 64 896 896"
              data-icon="check"
              width="1em"
              height="1em"
              :fill="theme"
              aria-hidden="true"
              focusable="false"
            >
              <path
                d="M912 190h-69.9c-9.8 0-19.1 4.5-25.1 12.2L404.7 724.5 207 474a32 32 0 0 0-25.1-12.2H112c-6.7 0-10.4 7.7-6.3 12.9l273.9 347c12.8 16.2 37.4 16.2 50.3 0l488.4-618.9c4.1-5.1.4-12.8-6.3-12.8z"
              />
            </svg>
          </i>
        </div>
      </div>
      <div class="setting-drawer-block-checbox-item" @click="handleTheme(SideThemeEnum.LIGHT)">
        <img src="@/assets/images/light.svg" alt="light" />
        <div v-if="sideTheme === 'theme-light'" class="setting-drawer-block-checbox-selectIcon" style="display: block">
          <i aria-label="图标: check" class="anticon anticon-check">
            <svg
              viewBox="64 64 896 896"
              data-icon="check"
              width="1em"
              height="1em"
              :fill="theme"
              aria-hidden="true"
              focusable="false"
            >
              <path
                d="M912 190h-69.9c-9.8 0-19.1 4.5-25.1 12.2L404.7 724.5 207 474a32 32 0 0 0-25.1-12.2H112c-6.7 0-10.4 7.7-6.3 12.9l273.9 347c12.8 16.2 37.4 16.2 50.3 0l488.4-618.9c4.1-5.1.4-12.8-6.3-12.8z"
              />
            </svg>
          </i>
        </div>
      </div>
    </div>
    <div class="drawer-item">
      <span>主题颜色</span>
      <span class="comp-style">
        <el-color-picker v-model="theme" :predefine="predefineColors" @change="themeChange" />
      </span>
    </div>
    <div class="drawer-item">
      <span>深色模式</span>
      <span class="comp-style">
        <el-switch v-model="isDark" class="drawer-switch" />
      </span>
    </div>
    <div class="drawer-item">
      <span>页面圆角</span>
      <span class="comp-style">
        <el-slider v-model="radiusBase" :min="0" :max="32" :step="2" style="width: 120px" @change="radiusBaseChange" />
      </span>
    </div>
    <div class="drawer-item message-motion-setting">
      <span>消息提醒</span>
      <el-radio-group v-model="settingsStore.messageMotion" size="small" aria-label="消息提醒">
        <el-tooltip
          placement="top"
          :show-after="300"
          :popper-options="{ modifiers: [{ name: 'preventOverflow', options: { padding: 12 } }] }"
          :popper-style="{ maxWidth: 'min(260px, calc(100vw - 24px))' }"
        >
          <template #content>
            有未读消息时，每 8 秒轻跳一下；新消息合并后轻跳两下。
            <br />
            悬停、聚焦、打开消息盒子或页面在后台时暂停。
            <br />
            系统开启“减少动态效果”时不播放动画。
          </template>
          <el-radio-button value="default">默认</el-radio-button>
        </el-tooltip>
        <el-tooltip
          content="不播放消息图标动画，未读数量和红色角标正常显示。"
          placement="top"
          :show-after="300"
          :popper-options="{ modifiers: [{ name: 'preventOverflow', options: { padding: 12 } }] }"
          :popper-style="{ maxWidth: 'min(260px, calc(100vw - 24px))' }"
        >
          <el-radio-button value="off">关闭</el-radio-button>
        </el-tooltip>
        <el-tooltip
          placement="top"
          :show-after="300"
          :popper-options="{ modifiers: [{ name: 'preventOverflow', options: { padding: 12 } }] }"
          :popper-style="{ maxWidth: 'min(260px, calc(100vw - 24px))' }"
        >
          <template #content>
            有未读消息时，每 5 秒轻跳两下。
            <br />
            悬停、聚焦、打开消息盒子或页面在后台时暂停。
            <br />
            系统开启“减少动态效果”时不播放动画。
          </template>
          <el-radio-button value="strong">强提醒</el-radio-button>
        </el-tooltip>
      </el-radio-group>
    </div>

    <el-divider />

    <h3 class="drawer-title">系统布局配置</h3>

    <div class="drawer-item">
      <span>开启 Tags-Views</span>
      <span class="comp-style">
        <el-switch v-model="settingsStore.tagsView" class="drawer-switch" />
      </span>
    </div>

    <div class="drawer-item">
      <span>持久化标签页</span>
      <span class="comp-style">
        <el-switch v-model="settingsStore.tagsViewPersist" :disabled="!settingsStore.tagsView" class="drawer-switch" />
      </span>
    </div>

    <div class="drawer-item">
      <span>显示页签图标</span>
      <span class="comp-style">
        <el-switch v-model="settingsStore.tagsIcon" :disabled="!settingsStore.tagsView" class="drawer-switch" />
      </span>
    </div>

    <div class="drawer-item">
      <span>固定 Header</span>
      <span class="comp-style">
        <el-switch v-model="settingsStore.fixedHeader" class="drawer-switch" />
      </span>
    </div>

    <div class="drawer-item">
      <span>显示 Logo</span>
      <span class="comp-style">
        <el-switch v-model="settingsStore.sidebarLogo" class="drawer-switch" />
      </span>
    </div>

    <div class="drawer-item">
      <span>动态标题</span>
      <span class="comp-style">
        <el-switch v-model="settingsStore.dynamicTitle" class="drawer-switch" @change="dynamicTitleChange" />
      </span>
    </div>

    <div class="drawer-item">
      <span>全高表格</span>
      <span class="comp-style">
        <el-switch v-model="settingsStore.fullHeightTable" class="drawer-switch" />
      </span>
    </div>

    <template #footer>
      <div class="settings-actions">
        <el-button data-action="submit" type="primary" plain icon="DocumentAdd" @click="saveSetting">
          保存配置
        </el-button>
        <el-button data-action="cancel" plain icon="Refresh" @click="resetSetting">重置配置</el-button>
      </div>
    </template>
  </el-drawer>
</template>

<script setup lang="ts">
import { NavTypeEnum } from '@/enums/NavTypeEnum';
import { SideThemeEnum } from '@/enums/SideThemeEnum';
import modal from '@/plugins/modal';
import defaultSettings from '@/settings';
import { useAppStore } from '@/store/modules/app';
import { usePermissionStore } from '@/store/modules/permission';
import { useSettingsStore } from '@/store/modules/settings';
import { useDynamicTitle } from '@/utils/dynamicTitle';
import { handleThemeStyle } from '@/utils/theme';

const appStore = useAppStore();
const settingsStore = useSettingsStore();
const permissionStore = usePermissionStore();

const showSettings = ref(false);
const theme = ref(settingsStore.theme);
const preferredSideTheme = ref<SideThemeEnum>(
  settingsStore.sideTheme === SideThemeEnum.LIGHT ? SideThemeEnum.LIGHT : SideThemeEnum.DARK
);
const storeSettings = computed(() => settingsStore);
const predefineColors = ref(['#409EFF', '#ff4500', '#ff8c00', '#ffd700', '#90ee90', '#00ced1', '#1e90ff', '#c71585']);
const navType = ref(settingsStore.navType);
const radiusBase = ref(settingsStore.radiusBase);
// 是否暗黑模式
const isDark = useDark({
  storageKey: 'useDarkKey',
  valueDark: 'dark',
  valueLight: 'light'
});
const sideTheme = computed(() => (isDark.value ? SideThemeEnum.DARK : preferredSideTheme.value));
// 匹配菜单颜色
watch(
  isDark,
  () => {
    if (isDark.value) {
      settingsStore.sideTheme = SideThemeEnum.DARK;
    } else {
      settingsStore.sideTheme = preferredSideTheme.value;
    }
  },
  { immediate: true }
);

/** 菜单导航设置 */
watch(
  navType,
  val => {
    if (val === NavTypeEnum.TOP) {
      appStore.toggleSideBarHide(true);
      permissionStore.setSidebarRouters(permissionStore.defaultRoutes as any);
    } else if (val === NavTypeEnum.LEFT) {
      appStore.toggleSideBarHide(false);
      permissionStore.setSidebarRouters(permissionStore.defaultRoutes as any);
    } else if (val === NavTypeEnum.MIX) {
      appStore.toggleSideBarHide(false);
    }
  },
  { immediate: true }
);

const handleNavType = (val: NavTypeEnum) => {
  settingsStore.navType = val;
  navType.value = val;
};

const dynamicTitleChange = () => {
  // 动态设置网页标题
  useDynamicTitle();
};

const themeChange = (val: string) => {
  settingsStore.theme = val;
  handleThemeStyle(val);
};
const radiusBaseChange = (val: number) => {
  settingsStore.radiusBase = val;
  // 更新 CSS 变量
  document.documentElement.style.setProperty('--app-radius-base', `${val}px`);
};
const handleTheme = (val: string) => {
  preferredSideTheme.value = val === SideThemeEnum.LIGHT ? SideThemeEnum.LIGHT : SideThemeEnum.DARK;
  // 深色模式开启时侧栏固定使用深色，但保留用户的侧栏偏好供关闭后恢复。
  settingsStore.sideTheme = sideTheme.value;
};
const saveSetting = () => {
  modal.loading('正在保存到本地，请稍候...');
  const settings = useStorage<LayoutSetting>('layout-setting', defaultSettings);
  if (!storeSettings.value.tagsViewPersist) {
    localStorage.removeItem('tags-view-visited');
  }
  settings.value.tagsView = storeSettings.value.tagsView;
  settings.value.tagsViewPersist = storeSettings.value.tagsViewPersist;
  settings.value.tagsIcon = storeSettings.value.tagsIcon;
  settings.value.fixedHeader = storeSettings.value.fixedHeader;
  settings.value.sidebarLogo = storeSettings.value.sidebarLogo;
  settings.value.dynamicTitle = storeSettings.value.dynamicTitle;
  settings.value.sideTheme = preferredSideTheme.value;
  settings.value.theme = storeSettings.value.theme;
  settings.value.navType = storeSettings.value.navType;
  settings.value.radiusBase = storeSettings.value.radiusBase;
  settings.value.fullHeightTable = storeSettings.value.fullHeightTable;
  settings.value.messageMotion = storeSettings.value.messageMotion;
  setTimeout(() => {
    modal.closeLoading();
  }, 1000);
};
const resetSetting = () => {
  modal.loading('正在清除设置缓存并刷新，请稍候...');
  localStorage.removeItem('tags-view-visited');
  useStorage<any>('layout-setting', null).value = null;
  setTimeout('window.location.reload()', 1000);
};
const openSetting = () => {
  showSettings.value = true;
};

onMounted(() => {
  radiusBaseChange(storeSettings.value.radiusBase);
});

defineExpose({
  openSetting
});
</script>

<style lang="scss" scoped>
.settings-drawer {
  :deep(.el-drawer__body) {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 18px 18px 20px;
    min-height: 0;
    overflow-y: auto;

    > * {
      flex-shrink: 0;
    }
  }

  :deep(.el-drawer__footer) {
    flex-shrink: 0;
    padding: 14px 18px calc(14px + env(safe-area-inset-bottom, 0px));
    border-top: 1px solid var(--app-surface-border);
    background: var(--app-surface-bg);
  }
}

.settings-actions {
  display: flex;
  gap: 10px;

  .el-button {
    flex: 1;
    min-width: 0;
    margin: 0;
  }
}

.setting-drawer-title {
  margin-bottom: 12px;
  color: var(--app-text-title);
  line-height: 22px;
  font-weight: bold;
  .drawer-title {
    font-size: 14px;
  }
}
.setting-drawer-block-checbox {
  display: flex;
  justify-content: flex-start;
  align-items: center;
  margin-top: 10px;
  margin-bottom: 20px;

  .setting-drawer-block-checbox-item {
    position: relative;
    margin-right: 16px;
    border-radius: 12px;
    cursor: pointer;
    overflow: hidden;
    border: 1px solid var(--app-surface-border);
    transition:
      border-color 0.2s ease,
      transform 0.2s ease;

    &:hover {
      border-color: rgba(64, 158, 255, 0.28);
      transform: translateY(-1px);
    }

    img {
      width: 48px;
      height: 48px;
      display: block;
    }

    .custom-img {
      width: 48px;
      height: 38px;
      border-radius: 5px;
      box-shadow: 1px 1px 2px #898484;
    }

    .setting-drawer-block-checbox-selectIcon {
      position: absolute;
      top: 0;
      right: 0;
      width: 100%;
      height: 100%;
      padding-top: 15px;
      padding-left: 24px;
      color: var(--app-accent-strong);
    }
  }
}

.drawer-item {
  padding: 12px 0;
  font-size: 14px;
  color: var(--app-text-title);
  border-bottom: 1px solid var(--app-surface-border);

  .comp-style {
    float: right;
    margin: -3px 8px 0px 0px;
  }
}

.message-motion-setting {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;

  > span {
    flex-shrink: 0;
  }

  .el-radio-group {
    display: flex;
    flex: 1;
    flex-wrap: nowrap;
    min-width: 0;
    gap: 4px;
  }

  :deep(.el-radio-button) {
    flex: 1 1 0;
    min-width: 0;
    margin: 0;
  }

  :deep(.el-radio-button__inner) {
    width: 100%;
    padding: 8px 6px;
    border-left: 1px solid var(--el-border-color);
  }

  :deep(.el-radio-button.is-active .el-radio-button__inner) {
    border-color: var(--el-color-primary);
  }
}

// 导航模式
.nav-wrap {
  display: flex;
  justify-content: flex-start;
  align-items: center;
  margin-top: 10px;
  margin-bottom: 20px;

  .activeItem {
    border: 2px solid #{'var(--theme)'} !important;
  }

  .item {
    position: relative;
    margin-right: 16px;
    cursor: pointer;
    width: 56px;
    height: 48px;
    border-radius: 12px;
    background: var(--app-elevated-soft-bg);
    border: 2px solid transparent;
    transition:
      transform 0.2s ease,
      border-color 0.2s ease;

    &:hover {
      transform: translateY(-1px);
    }
  }

  .left {
    b:first-child {
      display: block;
      height: 30%;
      background: #fff;
    }

    b:last-child {
      width: 30%;
      background: #1b2a47;
      position: absolute;
      height: 100%;
      top: 0;
      border-radius: 4px 0 0 4px;
    }
  }

  .mix {
    b:first-child {
      border-radius: 4px 4px 0 0;
      display: block;
      height: 30%;
      background: #1b2a47;
    }

    b:last-child {
      width: 30%;
      background: #1b2a47;
      position: absolute;
      height: 70%;
      border-radius: 0 0 0 4px;
    }
  }

  .top {
    b:first-child {
      display: block;
      height: 30%;
      background: #1b2a47;
      border-radius: 4px 4px 0 0;
    }

    b:last-child {
      display: none;
    }
  }
}
</style>
