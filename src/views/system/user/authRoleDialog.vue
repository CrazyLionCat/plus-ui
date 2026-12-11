<template>
  <el-dialog
    v-model="dialog.visible"
    title="分配角色"
    width="min(860px, calc(100vw - 32px))"
    append-to-body
    destroy-on-close
    :close-on-click-modal="false"
    :close-on-press-escape="!saving"
    :show-close="!saving"
    @closed="handleClosed"
  >
    <div v-loading="loading" class="auth-role-content">
      <el-descriptions :column="isMobile ? 1 : 2" border class="auth-role-user">
        <el-descriptions-item label="用户账号">{{ user.userName || '—' }}</el-descriptions-item>
        <el-descriptions-item label="用户昵称">{{ user.nickName || '—' }}</el-descriptions-item>
      </el-descriptions>
      <el-result v-if="loadError" icon="error" title="角色加载失败">
        <template #extra><el-button data-action="sync" @click="loadRoles">重试</el-button></template>
      </el-result>
      <template v-else>
        <el-table :data="pageRoles" row-key="roleId" border class="data-table" max-height="360" @row-click="clickRow">
          <el-table-column width="48" align="center">
            <template #header>
              <el-checkbox
                :model-value="allPageSelected"
                :indeterminate="somePageSelected && !allPageSelected"
                :disabled="!selectablePageRoles.length"
                aria-label="选择当前页角色"
                @change="selectPage"
                @click.stop
              />
            </template>
            <template #default="{ row }">
              <el-checkbox
                v-model="row.flag"
                :disabled="!checkSelectable(row)"
                :aria-label="`选择角色${row.roleName}`"
                @click.stop
              />
            </template>
          </el-table-column>
          <el-table-column label="角色名称" prop="roleName" min-width="150" show-overflow-tooltip />
          <el-table-column label="权限字符" prop="roleKey" min-width="150" show-overflow-tooltip />
          <el-table-column label="状态" width="90" align="center">
            <template #default="{ row }"><dict-tag :options="sys_normal_disable" :value="row.status" /></template>
          </el-table-column>
          <el-table-column label="数据范围" min-width="180" show-overflow-tooltip>
            <template #default="{ row }">{{ dataScopeLabels[row.dataScope] || '—' }}</template>
          </el-table-column>
          <el-table-column label="备注" min-width="160" show-overflow-tooltip>
            <template #default="{ row }">{{ row.remark || '—' }}</template>
          </el-table-column>
        </el-table>
        <pagination
          v-show="roles.length > pageSize"
          v-model:page="pageNum"
          v-model:limit="pageSize"
          :total="roles.length"
          :auto-scroll="false"
          :layout="isMobile ? 'prev, pager, next' : 'total, sizes, prev, pager, next'"
        />
      </template>
    </div>
    <template #footer>
      <div class="auth-role-footer">
        <span v-if="!loading && !loadError" class="selection-count" aria-live="polite">
          已选 {{ selectedRoleIds.length }} 个角色
        </span>
        <div class="footer-actions">
          <el-button data-action="cancel" :disabled="saving" @click="closeDialog">取消</el-button>
          <el-button
            data-action="submit"
            type="primary"
            :loading="saving"
            :disabled="loading || loadError || !selectedRoleIds.length || !hasChanges"
            @click="submitForm"
          >
            保存
          </el-button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core';
import type { RoleVO } from '@/api/system/role/types';
import type { UserVO } from '@/api/system/user/types';
import { getAuthRole, updateAuthRole } from '@/api/system/user';
import { useDialogState } from '@/hooks/dialog/useDialogState';
import modal from '@/plugins/modal';
import { useDict } from '@/utils/dict';
import { extractErrorMessage, isHandledRequestError } from '@/utils/request';

const emit = defineEmits<{ saved: []; closed: [] }>();
const { dialog, openDialog: showDialog, closeDialog } = useDialogState('分配角色');
const { sys_normal_disable } = toRefs<any>(useDict('sys_normal_disable'));
const isMobile = useMediaQuery('(max-width: 768px)');
const dataScopeLabels: Record<string, string> = {
  '1': '全部数据权限',
  '2': '自定数据权限',
  '3': '本部门数据权限',
  '4': '本部门及以下数据权限',
  '5': '仅本人数据权限',
  '6': '部门及以下或本人数据权限'
};
const user = ref<Partial<UserVO>>({});
const roles = ref<RoleVO[]>([]);
const loading = ref(false);
const saving = ref(false);
const loadError = ref(false);
const pageNum = ref(1);
const pageSize = ref(10);
const originalRoleIds = ref<string[]>([]);
const pageRoles = computed(() =>
  roles.value.slice((pageNum.value - 1) * pageSize.value, pageNum.value * pageSize.value)
);
const selectedRoleIds = computed(() =>
  roles.value
    .filter(role => role.flag)
    .map(role => String(role.roleId))
    .toSorted()
);
const hasChanges = computed(() => selectedRoleIds.value.join(',') !== originalRoleIds.value.join(','));
let requestVersion = 0;

const checkSelectable = (role: { status?: string }) => role.status === '0' && !loading.value && !saving.value;
const selectablePageRoles = computed(() => pageRoles.value.filter(checkSelectable));
const allPageSelected = computed(
  () => selectablePageRoles.value.length > 0 && selectablePageRoles.value.every(role => role.flag)
);
const somePageSelected = computed(() => selectablePageRoles.value.some(role => role.flag));
const clickRow = (role: RoleVO) => {
  if (checkSelectable(role)) role.flag = !role.flag;
};
const selectPage = (checked: boolean | string | number) => {
  selectablePageRoles.value.forEach(role => {
    role.flag = checked === true;
  });
};

const loadRoles = async () => {
  const version = ++requestVersion;
  loading.value = true;
  loadError.value = false;
  try {
    const res = await getAuthRole(user.value.userId!);
    if (version !== requestVersion || !dialog.visible) return;
    user.value = res.data.user;
    roles.value = res.data.roles;
    originalRoleIds.value = [...selectedRoleIds.value];
  } catch {
    if (version === requestVersion) loadError.value = true;
  } finally {
    if (version === requestVersion) loading.value = false;
  }
};

/** 打开指定用户的角色分配弹窗，每次重新读取现有授权。 */
const openDialog = (row: Partial<UserVO>) => {
  user.value = { ...row };
  roles.value = [];
  originalRoleIds.value = [];
  pageNum.value = 1;
  pageSize.value = 10;
  showDialog();
  void loadRoles();
};
const submitForm = async () => {
  if (loading.value || saving.value || loadError.value || !hasChanges.value) return;
  if (!selectedRoleIds.value.length) {
    modal.msgWarning('请至少选择一个角色');
    return;
  }
  saving.value = true;
  try {
    await updateAuthRole({ userId: String(user.value.userId), roleIds: selectedRoleIds.value.join(',') });
    modal.msgSuccess('分配成功');
    closeDialog();
    emit('saved');
  } catch (error) {
    // 保留本次选择供重试，统一拦截器已经提示的错误不再重复显示。
    if (!isHandledRequestError(error)) modal.msgError((await extractErrorMessage(error)) || '角色分配失败，请重试');
  } finally {
    saving.value = false;
  }
};
const handleClosed = () => {
  requestVersion++;
  roles.value = [];
  user.value = {};
  emit('closed');
};
onBeforeUnmount(() => {
  requestVersion++;
});
defineExpose({ openDialog });
</script>

<style lang="scss" scoped>
.auth-role-content {
  min-height: 180px;
}
.auth-role-user {
  margin-bottom: 16px;
}
.auth-role-content :deep(.pagination-container) {
  padding-bottom: 0;
}
.auth-role-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.selection-count {
  color: var(--el-text-color-secondary);
  font-size: 13px;
}
.footer-actions {
  margin-left: auto;
  flex-shrink: 0;
}
</style>
