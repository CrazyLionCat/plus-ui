<template>
  <div class="account-log">
    <div v-if="loadError" class="log-error" role="alert">
      记录加载失败
      <el-button data-action="sync" link type="primary" :loading="loading" @click="getList">重试</el-button>
    </div>
    <el-table v-loading="loading" :data="rows" stripe height="100%" class="data-table log-table">
      <template v-if="isLogin">
        <el-table-column align="center" label="IP地址" prop="ipaddr" min-width="160" show-overflow-tooltip />
        <el-table-column align="center" label="登录地点" prop="loginLocation" min-width="160" show-overflow-tooltip />
        <el-table-column align="center" label="浏览器" prop="browser" width="130" show-overflow-tooltip>
          <template #default="{ row }"><device-value :value="row.browser" kind="browser" /></template>
        </el-table-column>
        <el-table-column align="center" label="操作系统" prop="os" width="140" show-overflow-tooltip>
          <template #default="{ row }"><device-value :value="row.os" kind="system" /></template>
        </el-table-column>
        <el-table-column align="center" label="登录状态" width="90">
          <template #default="{ row }"><dict-tag :options="sys_common_status" :value="row.status" /></template>
        </el-table-column>
        <el-table-column align="center" label="描述" prop="msg" min-width="180" show-overflow-tooltip />
      </template>
      <template v-else>
        <el-table-column align="center" label="系统模块" prop="title" min-width="180" show-overflow-tooltip />
        <el-table-column align="center" label="操作类型" width="100">
          <template #default="{ row }"><dict-tag :options="sys_oper_type" :value="row.businessType" /></template>
        </el-table-column>
        <el-table-column align="center" label="操作地址" prop="operIp" min-width="160" show-overflow-tooltip />
        <el-table-column align="center" label="浏览器" prop="browser" width="130" show-overflow-tooltip>
          <template #default="{ row }"><device-value :value="row.browser" kind="browser" /></template>
        </el-table-column>
        <el-table-column align="center" label="操作系统" prop="os" width="140" show-overflow-tooltip>
          <template #default="{ row }"><device-value :value="row.os" kind="system" /></template>
        </el-table-column>
        <el-table-column align="center" label="操作状态" width="90">
          <template #default="{ row }"><dict-tag :options="sys_common_status" :value="row.status" /></template>
        </el-table-column>
      </template>
      <el-table-column
        align="center"
        :label="isLogin ? '登录时间' : '操作时间'"
        :prop="isLogin ? 'loginTime' : 'operTime'"
        width="180"
        show-overflow-tooltip
      >
        <template #default="{ row }">{{ parseTime(isLogin ? row.loginTime : row.operTime) }}</template>
      </el-table-column>
      <el-table-column v-if="!isLogin" label="操作" fixed="right" align="center" width="88" class-name="table-actions">
        <template #default="{ row }">
          <div class="table-action-buttons is-icon">
            <el-tooltip content="详情" placement="top">
              <el-button
                data-action="view"
                link
                type="info"
                icon="View"
                aria-label="查看操作详情"
                @click="showDetail(row.operId)"
              />
            </el-tooltip>
          </div>
        </template>
      </el-table-column>
    </el-table>
    <pagination
      v-show="total > 0"
      v-model:page="page"
      v-model:limit="pageSize"
      :total="total"
      :layout="isMobile ? 'prev, pager, next' : 'total, sizes, prev, pager, next, jumper'"
      :pager-count="isMobile ? 5 : 7"
      :auto-scroll="false"
      @pagination="getList"
    />
    <oper-info-dialog v-if="!isLogin" ref="operInfoDialogRef" />
  </div>
</template>
<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core';
import type { LoginInfoVO } from '@/api/monitor/logininfo/types';
import type { OperLogVO } from '@/api/monitor/operlog/types';
import { listMyLoginInfo } from '@/api/monitor/logininfo';
import { listMyOperLog } from '@/api/monitor/operlog';
import DeviceValue from '@/components/DeviceValue/index.vue';
import { useDict } from '@/utils/dict';
import { parseTime } from '@/utils/ruoyi';
import OperInfoDialog from '@/views/monitor/operlog/operInfoDialog.vue';

const props = defineProps<{ kind: 'login' | 'activity' }>();
const isLogin = computed(() => props.kind === 'login');
const { sys_common_status, sys_oper_type } = toRefs<any>(useDict('sys_common_status', 'sys_oper_type'));
const rows = ref<(LoginInfoVO | OperLogVO)[]>([]);
const page = ref(1);
const pageSize = ref(10);
const total = ref(0);
const loading = ref(false);
const loadError = ref(false);
const isMobile = useMediaQuery('(max-width: 768px)');
const operInfoDialogRef = ref<InstanceType<typeof OperInfoDialog>>();
const showDetail = (operId: string | number) => {
  const row = rows.value.find((item): item is OperLogVO => 'operId' in item && item.operId === operId);
  if (row) operInfoDialogRef.value?.openDialog(row);
};
let requestVersion = 0;
const getList = async () => {
  const version = ++requestVersion;
  loading.value = true;
  loadError.value = false;
  try {
    // 日志被清理后，忽略越界页响应并重新查询有效页。
    for (let attempt = 0; attempt < 3; attempt++) {
      const requestedPage = page.value;
      const requestedSize = pageSize.value;
      const query = { pageNum: requestedPage, pageSize: requestedSize };
      const res = isLogin.value ? await listMyLoginInfo(query) : await listMyOperLog(query);
      if (version !== requestVersion) return;
      const count = res.data?.total || 0;
      const lastPage = Math.max(1, Math.ceil(count / requestedSize));
      total.value = count;
      if (requestedPage > lastPage) {
        page.value = lastPage;
        rows.value = [];
        if (count === 0) return;
        continue;
      }
      rows.value = res.data?.rows || [];
      return;
    }
    loadError.value = true;
  } catch {
    if (version === requestVersion) loadError.value = true;
  } finally {
    if (version === requestVersion) loading.value = false;
  }
};
onActivated(getList);
</script>
<style lang="scss" scoped>
.account-log {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}
.log-table {
  flex: 1;
  min-height: 0;
}
.account-log :deep(.pagination-container) {
  flex-shrink: 0;
}
.log-error {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
  margin-bottom: 12px;
  color: var(--el-color-danger);
  font-size: 13px;
}
</style>
