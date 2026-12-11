<template>
  <div class="profile-table-wrap">
    <el-table :data="devices" stripe height="100%" class="data-table profile-device-table">
      <el-table-column label="登录平台" align="center" width="150">
        <template #default="scope">
          {{ deviceLabel(scope.row.deviceType) }}
          <el-tag v-if="isCurrentDevice(scope.row.tokenId)" size="small" type="success" class="current-device">
            当前设备
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="IP地址" align="center" prop="ipaddr" min-width="160" show-overflow-tooltip />
      <el-table-column label="登录地址" align="center" prop="loginLocation" min-width="180" show-overflow-tooltip />
      <el-table-column label="浏览器" align="center" prop="browser" width="130" show-overflow-tooltip>
        <template #default="{ row }">
          <device-value :value="row.browser" kind="browser" />
        </template>
      </el-table-column>
      <el-table-column label="系统" align="center" prop="os" width="140" show-overflow-tooltip>
        <template #default="{ row }">
          <device-value :value="row.os" kind="system" />
        </template>
      </el-table-column>
      <el-table-column label="登录时间" align="center" prop="loginTime" width="180" show-overflow-tooltip>
        <template #default="scope">
          <span>{{ parseTime(scope.row.loginTime) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="操作" fixed="right" align="center" width="128" class-name="table-actions">
        <template #default="scope">
          <div class="table-action-buttons is-text">
            <el-button
              data-action="danger"
              class="device-remove"
              link
              type="danger"
              :loading="removingToken === scope.row.tokenId"
              :disabled="removingToken !== null"
              @click="handldDelOnline(scope.row.tokenId)"
            >
              {{ isCurrentDevice(scope.row.tokenId) ? '退出登录' : '强制下线' }}
            </el-button>
          </div>
        </template>
      </el-table-column>
    </el-table>
  </div>
</template>

<script setup name="Online" lang="ts">
import type { OnlineVO } from '@/api/monitor/online/types';
import { delOnline, getOnline } from '@/api/monitor/online';
import DeviceValue from '@/components/DeviceValue/index.vue';
import modal from '@/plugins/modal';
import tab from '@/plugins/tab';
import { useUserStore } from '@/store/modules/user';
import { getToken } from '@/utils/auth';
import { useDict } from '@/utils/dict';
import { propTypes } from '@/utils/propTypes';
import { extractErrorMessage, isHandledRequestError } from '@/utils/request';
import { parseTime } from '@/utils/ruoyi';

const { sys_device_type } = toRefs<any>(useDict('sys_device_type'));

const props = defineProps({
  devices: propTypes.any.isRequired
});
const devices = computed(() => props.devices);
const emit = defineEmits<{ removed: [tokenId: string]; refreshed: [data: OnlineVO[]] }>();
const removingToken = ref<string | null>(null);
const userStore = useUserStore();
const router = useRouter();
const isCurrentDevice = (tokenId: string) => tokenId === getToken();
const deviceLabel = (value: string) =>
  sys_device_type.value?.find((item: DictDataOption) => String(item.value) === String(value))?.label || value || '-';

/** 下线当前账号的指定设备，成功后通知父组件刷新列表。 */
const handldDelOnline = async (tokenId: string) => {
  if (removingToken.value !== null) return;
  removingToken.value = tokenId;
  try {
    if (isCurrentDevice(tokenId)) {
      await modal.confirm('确定退出当前登录吗？');
      await userStore.logout();
      const redirect = encodeURIComponent(router.currentRoute.value.fullPath || '/');
      await tab.closeAllPage();
      await router.replace({ path: '/login', query: { redirect } });
      return;
    }
    await modal.confirm('下线设备后，该设备需要重新登录，确定继续吗？');
    let refreshed = false;
    try {
      await delOnline(tokenId, false);
    } catch (error) {
      const current = await getOnline(false).catch(() => null);
      if (current?.data?.rows) {
        emit('refreshed', current.data.rows);
        refreshed = true;
      }
      if (!current?.data?.rows || current.data.rows.some(item => item.tokenId === tokenId)) {
        if (!isHandledRequestError(error)) {
          modal.msgError(
            current?.data?.rows
              ? (await extractErrorMessage(error)) || '设备下线失败，请重试'
              : '暂时无法确认下线结果，请重新进入登录设备查看'
          );
        }
        return;
      }
    }
    modal.msgSuccess('设备已下线');
    if (!refreshed) emit('removed', tokenId);
  } catch {
    // 取消操作保持列表；请求失败由统一请求拦截器提示。
  } finally {
    removingToken.value = null;
  }
};
</script>

<style lang="scss" scoped>
.profile-table-wrap {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  width: 100%;
}
.profile-device-table {
  flex: 1;
  min-height: 0;
}
.current-device {
  margin-left: 6px;
}

.profile-device-table :deep(th.el-table__cell) {
  font-weight: 600;
}
</style>
