<template>
  <div class="p-2 app-container role-auth-user-page">
    <div class="search-wrap">
      <el-card shadow="hover" class="search-panel" :class="{ 'is-collapsed': !showSearch }">
        <template #header>
          <div class="panel-heading search-panel-toggle" @click.stop="showSearch = !showSearch">
            <div><h3>筛选条件</h3></div>
          </div>
        </template>
        <el-form ref="queryFormRef" :model="queryParams" :inline="true" class="query-form">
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
    </div>
    <el-card shadow="hover" class="table-panel">
      <template #header>
        <div class="toolbar-shell">
          <div class="table-heading">
            <h3>已授权用户</h3>
          </div>
          <div class="toolbar-actions">
            <el-button
              data-action="add"
              v-hasPermi="['system:role:edit']"
              :disabled="busy"
              type="primary"
              plain
              icon="Plus"
              @click="openSelectUser"
            >
              添加用户
            </el-button>
            <el-button
              data-action="danger"
              v-hasPermi="['system:role:edit']"
              type="danger"
              plain
              icon="CircleClose"
              :disabled="multiple || busy"
              :loading="removing === 'batch'"
              @click="cancelAuthUserAll"
            >
              批量取消授权
            </el-button>
            <el-button data-action="cancel" :disabled="removing !== null" plain icon="Close" @click="handleClose">
              关闭
            </el-button>
            <right-toolbar v-model:show-search="showSearch" :search="false" @query-table="getList"></right-toolbar>
          </div>
        </div>
      </template>
      <el-table
        ref="tableRef"
        v-loading="loading"
        border
        class="data-table"
        :data="userList"
        row-key="userId"
        @selection-change="handleSelectionChange"
      >
        <el-table-column type="selection" width="48" align="center" :selectable="() => !busy" />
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
        <el-table-column label="操作" fixed="right" align="center" width="88" class-name="table-actions">
          <template #default="scope">
            <div class="table-action-buttons is-icon">
              <el-tooltip content="取消授权" placement="top">
                <el-button
                  data-action="danger"
                  v-hasPermi="['system:role:edit']"
                  link
                  type="danger"
                  icon="CircleClose"
                  :disabled="busy"
                  :loading="removing === String(scope.row.userId)"
                  @click="cancelAuthUser(scope.row)"
                ></el-button>
              </el-tooltip>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <pagination
        v-show="total > 0"
        v-model:page="queryParams.pageNum"
        v-model:limit="queryParams.pageSize"
        :total="total"
        @pagination="getList"
      />
      <select-user ref="selectRef" :role-id="queryParams.roleId" @ok="getList" />
    </el-card>
  </div>
</template>

<script setup name="AuthUser" lang="ts">
import { allocatedUserList, authUserCancel, authUserCancelAll } from '@/api/system/role';
import { UserQuery } from '@/api/system/user/types';
import { UserVO } from '@/api/system/user/types';
import { useSearchReset } from '@/hooks/form/useSearchReset';
import { useSearchToggle } from '@/hooks/form/useSearchToggle';
import { useTableSelection } from '@/hooks/table/useTableSelection';
import modal from '@/plugins/modal';
import tab from '@/plugins/tab';
import { useDict } from '@/utils/dict';
import { extractErrorMessage, isHandledRequestError } from '@/utils/request';
import { parseTime } from '@/utils/ruoyi';
import SelectUser from './selectUser.vue';

const route = useRoute();
const { sys_normal_disable } = toRefs<any>(useDict('sys_normal_disable'));

const userList = ref<UserVO[]>([]);
const loading = ref(false);
const { showSearch } = useSearchToggle();
const total = ref(0);
const removing = ref<string | null>(null);
const busy = computed(() => loading.value || removing.value !== null);

const queryFormRef = ref<ElFormInstance>();
const selectRef = ref<InstanceType<typeof SelectUser>>();
const tableRef = ref<ElTableInstance>();

const queryParams = reactive<UserQuery>({
  pageNum: 1,
  pageSize: 10,
  roleId: route.params.roleId as string,
  userName: undefined,
  phoneNumber: undefined
});
const {
  ids: userIds,
  multiple,
  handleSelectionChange,
  clearSelection
} = useTableSelection<UserVO>(item => item.userId);
let requestVersion = 0;

/** 查询授权用户列表 */
const getList = async () => {
  const version = ++requestVersion;
  tableRef.value?.clearSelection();
  clearSelection();
  loading.value = true;
  try {
    const res = await allocatedUserList({ ...queryParams });
    if (version !== requestVersion) return;
    total.value = res.data?.total || 0;
    const lastPage = Math.max(1, Math.ceil(total.value / queryParams.pageSize));
    if (queryParams.pageNum > lastPage) {
      queryParams.pageNum = lastPage;
      await getList();
      return;
    }
    userList.value = res.data?.rows || [];
  } catch {
    if (version === requestVersion) {
      userList.value = [];
      total.value = 0;
    }
  } finally {
    if (version === requestVersion) loading.value = false;
  }
};
/** 关闭当前分配页签并返回角色列表。只传路由地址，避免空 fullPath 干扰跳转。 */
const handleClose = () => {
  tab.closeOpenPage({ path: '/system/role' });
};
/** 搜索按钮操作 */
const handleQuery = () => {
  queryParams.pageNum = 1;
  getList();
};
const { resetQuery } = useSearchReset({
  queryFormRef,
  afterReset: () => {
    handleQuery();
  }
});
/** 打开授权用户表弹窗 */
const openSelectUser = () => {
  selectRef.value?.show();
};
/** 取消授权按钮操作 */
const cancelAuthUser = async (row: Partial<UserVO>) => {
  if (busy.value) return;
  const roleId = queryParams.roleId;
  removing.value = String(row.userId);
  try {
    await modal.confirm('确认取消用户“' + row.userName + '”的当前角色授权吗？');
    await authUserCancel({ userId: row.userId, roleId });
    modal.msgSuccess('取消授权成功');
    await getList();
  } catch (error) {
    if (error !== 'cancel' && error !== 'close' && !isHandledRequestError(error))
      modal.msgError((await extractErrorMessage(error)) || '取消授权失败');
  } finally {
    removing.value = null;
  }
};
/** 批量取消授权按钮操作 */
const cancelAuthUserAll = async () => {
  if (busy.value || !userIds.value.length) return;
  const roleId = queryParams.roleId;
  const uIds = userIds.value.join(',');
  removing.value = 'batch';
  try {
    await modal.confirm(`确认取消选中 ${userIds.value.length} 个用户的当前角色授权吗？`);
    await authUserCancelAll({ roleId, userIds: uIds });
    modal.msgSuccess('取消授权成功');
    await getList();
  } catch (error) {
    if (error !== 'cancel' && error !== 'close' && !isHandledRequestError(error))
      modal.msgError((await extractErrorMessage(error)) || '取消授权失败');
  } finally {
    removing.value = null;
  }
};

watch(
  () => route.params.roleId,
  roleId => {
    if (typeof roleId !== 'string' || !roleId) return;
    queryParams.roleId = roleId;
    queryParams.pageNum = 1;
    getList();
  },
  { immediate: true }
);
onBeforeUnmount(() => {
  requestVersion++;
});
</script>
