<template>
  <el-dialog
    v-model="visible"
    title="选择用户"
    width="min(900px, calc(100vw - 32px))"
    top="5vh"
    append-to-body
    destroy-on-close
    :close-on-click-modal="false"
    :close-on-press-escape="!saving"
    :show-close="!saving"
    class="select-user-dialog"
    @closed="resetSelection"
  >
    <div class="p-2 select-user-shell">
      <el-card shadow="hover" class="search-panel select-user-card">
        <el-form ref="queryFormRef" :model="queryParams" :inline="true" :disabled="saving" class="query-form">
          <el-form-item label="用户名称" prop="userName">
            <el-input
              v-model="queryParams.userName"
              placeholder="请输入用户名称"
              clearable
              @keyup.enter="handleQuery"
            />
          </el-form-item>
          <el-form-item label="手机号码" prop="phoneNumber">
            <el-input
              v-model="queryParams.phoneNumber"
              placeholder="请输入手机号码"
              clearable
              @keyup.enter="handleQuery"
            />
          </el-form-item>
          <el-form-item>
            <el-button data-action="edit" type="primary" icon="Search" @click="handleQuery">搜索</el-button>
            <el-button data-action="cancel" icon="Refresh" @click="resetQuery">重置</el-button>
          </el-form-item>
        </el-form>
      </el-card>

      <el-card shadow="hover" class="table-panel select-user-card">
        <el-table v-loading="loading" border class="data-table" :data="userList" height="260px" @row-click="clickRow">
          <el-table-column width="48" align="center">
            <template #header>
              <el-checkbox
                :model-value="allSelected"
                :indeterminate="someSelected && !allSelected"
                :disabled="loading || saving || !userList.length"
                aria-label="选择当前页用户"
                @change="selectPage"
                @click.stop
              />
            </template>
            <template #default="{ row }">
              <el-checkbox
                :model-value="selectedIds.has(String(row.userId))"
                :disabled="loading || saving"
                :aria-label="`选择用户${row.userName}`"
                @change="toggleUser(row.userId)"
                @click.stop
              />
            </template>
          </el-table-column>
          <el-table-column label="用户名称" prop="userName" min-width="140" show-overflow-tooltip />
          <el-table-column label="用户昵称" prop="nickName" min-width="150" show-overflow-tooltip />
          <el-table-column label="邮箱" prop="email" min-width="200" show-overflow-tooltip />
          <el-table-column label="手机号码" prop="phoneNumber" width="140" show-overflow-tooltip />
          <el-table-column label="状态" align="center" prop="status" width="90">
            <template #default="scope">
              <dict-tag :options="sys_normal_disable" :value="scope.row.status" />
            </template>
          </el-table-column>
          <el-table-column label="创建时间" align="center" prop="createTime" width="180">
            <template #default="scope">
              <span>{{ parseTime(scope.row.createTime) }}</span>
            </template>
          </el-table-column>
        </el-table>
        <pagination
          v-if="total > 0"
          v-model:page="queryParams.pageNum"
          v-model:limit="queryParams.pageSize"
          :total="total"
          :auto-scroll="false"
          :layout="isMobile ? 'prev, pager, next' : 'total, sizes, prev, pager, next'"
          @pagination="getList"
        />
      </el-card>
    </div>
    <template #footer>
      <div class="dialog-footer">
        <span class="selected-count">已选 {{ selectedIds.size }} 个用户</span>
        <el-button data-action="cancel" :disabled="saving" @click="visible = false">取消</el-button>
        <el-button
          data-action="submit"
          type="primary"
          :loading="saving"
          :disabled="loading || !selectedIds.size"
          @click="handleSelectUser"
        >
          确定
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup name="SelectUser" lang="ts">
import { useMediaQuery } from '@vueuse/core';
import { authUserSelectAll, unallocatedUserList } from '@/api/system/role';
import { UserVO } from '@/api/system/user/types';
import { UserQuery } from '@/api/system/user/types';
import modal from '@/plugins/modal';
import { useDict } from '@/utils/dict';
import { extractErrorMessage, isHandledRequestError } from '@/utils/request';
import { parseTime } from '@/utils/ruoyi';

const props = defineProps({
  roleId: {
    type: [Number, String],
    required: true
  }
});

const { sys_normal_disable } = toRefs<any>(useDict('sys_normal_disable'));

const userList = ref<UserVO[]>([]);
const visible = ref(false);
const total = ref(0);
const selectedIds = ref(new Set<string>());
const loading = ref(false);
const saving = ref(false);
const isMobile = useMediaQuery('(max-width: 768px)');
const allSelected = computed(
  () => userList.value.length > 0 && userList.value.every(user => selectedIds.value.has(String(user.userId)))
);
const someSelected = computed(() => userList.value.some(user => selectedIds.value.has(String(user.userId))));
let requestVersion = 0;

const queryParams = reactive<UserQuery>({
  pageNum: 1,
  pageSize: 10,
  roleId: undefined,
  userName: undefined,
  phoneNumber: undefined
});

const queryFormRef = ref<ElFormInstance>();
const resetSelection = () => {
  requestVersion++;
  selectedIds.value.clear();
  userList.value = [];
};

const show = () => {
  queryParams.roleId = props.roleId;
  queryParams.pageNum = 1;
  queryParams.userName = undefined;
  queryParams.phoneNumber = undefined;
  resetSelection();
  getList();
  visible.value = true;
};

/**
 * 选择行
 */
const toggleUser = (userId: UserVO['userId']) => {
  if (loading.value || saving.value) return;
  const id = String(userId);
  if (selectedIds.value.has(id)) selectedIds.value.delete(id);
  else selectedIds.value.add(id);
};
const clickRow = (row: UserVO) => toggleUser(row.userId);
const selectPage = (checked: boolean | string | number) => {
  if (loading.value || saving.value) return;
  userList.value.forEach(user => {
    if (checked === true) selectedIds.value.add(String(user.userId));
    else selectedIds.value.delete(String(user.userId));
  });
};

/** 查询数据 */
const getList = async () => {
  if (saving.value) return;
  const version = ++requestVersion;
  loading.value = true;
  try {
    const res = await unallocatedUserList({ ...queryParams });
    if (version !== requestVersion) return;
    userList.value = res.data?.rows || [];
    total.value = res.data?.total || 0;
  } catch {
    if (version === requestVersion) {
      userList.value = [];
      total.value = 0;
    }
  } finally {
    if (version === requestVersion) loading.value = false;
  }
};
/** 搜索按钮操作 */
const handleQuery = () => {
  queryParams.pageNum = 1;
  getList();
};
/** 重置按钮操作 */
const resetQuery = () => {
  queryFormRef.value?.resetFields();
  handleQuery();
};

const emit = defineEmits(['ok']);
/**选择授权用户操作 */
const handleSelectUser = async () => {
  const roleId = queryParams.roleId;
  if (loading.value || saving.value) return;
  const ids = [...selectedIds.value].join(',');
  if (ids == '') {
    modal.msgError('请选择要分配的用户');
    return;
  }
  saving.value = true;
  try {
    await authUserSelectAll({ roleId, userIds: ids });
    modal.msgSuccess('分配成功');
    emit('ok');
    visible.value = false;
  } catch (error) {
    if (!isHandledRequestError(error)) modal.msgError((await extractErrorMessage(error)) || '分配失败，请重试');
  } finally {
    saving.value = false;
  }
};
// 暴露
defineExpose({
  show
});
</script>

<style lang="scss" scoped>
@use '@/assets/styles/components/selector-dialog' as selectorDialog;

@include selectorDialog.shell-gap('.select-user-shell');
@include selectorDialog.dialog-body-padding('select-user-dialog');

.select-user-card :deep(.el-card__body) {
  padding: 14px 16px !important;
}
.dialog-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
}
.selected-count {
  margin-right: auto;
  color: var(--el-text-color-secondary);
  font-size: 13px;
}
.dialog-footer :deep(.el-button + .el-button) {
  margin-left: 0;
}
</style>
