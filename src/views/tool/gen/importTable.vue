<template>
  <el-dialog
    v-model="visible"
    title="导入表"
    width="min(1100px, calc(100vw - 32px))"
    top="5vh"
    append-to-body
    :close-on-click-modal="false"
    :close-on-press-escape="!saving"
    :show-close="!saving"
  >
    <el-form :model="queryParams" :inline="true" :disabled="loading || saving">
      <el-form-item label="数据源" prop="dataName">
        <el-select
          v-model="queryParams.dataName"
          filterable
          placeholder="请选择数据源"
          :disabled="loading || saving"
          @change="handleQuery"
        >
          <el-option v-for="item in dataNameList" :key="item" :label="item" :value="item"></el-option>
        </el-select>
      </el-form-item>
      <el-form-item label="表名称" prop="tableName">
        <el-input v-model="queryParams.tableName" placeholder="请输入表名称" clearable @keyup.enter="handleQuery" />
      </el-form-item>
      <el-form-item label="表描述" prop="tableComment">
        <el-input v-model="queryParams.tableComment" placeholder="请输入表描述" clearable @keyup.enter="handleQuery" />
      </el-form-item>
      <el-form-item>
        <el-button data-action="edit" type="primary" icon="Search" @click="handleQuery">搜索</el-button>
        <el-button data-action="cancel" icon="Refresh" @click="resetQuery">重置</el-button>
      </el-form-item>
    </el-form>
    <el-row>
      <el-table
        ref="tableRef"
        v-loading="loading"
        border
        :data="dbTableList"
        height="260px"
        @row-click="clickRow"
        @selection-change="handleSelectionChange"
      >
        <el-table-column type="selection" width="55" :selectable="() => !loading && !saving"></el-table-column>
        <el-table-column prop="tableName" label="表名称" :show-overflow-tooltip="true"></el-table-column>
        <el-table-column prop="tableComment" label="表描述" :show-overflow-tooltip="true"></el-table-column>
        <el-table-column prop="createTime" label="创建时间"></el-table-column>
        <el-table-column prop="updateTime" label="更新时间"></el-table-column>
      </el-table>
      <pagination
        v-show="total > 0"
        v-model:page="queryParams.pageNum"
        v-model:limit="queryParams.pageSize"
        :total="total"
        :disabled="loading || saving"
        :auto-scroll="false"
        @pagination="getList"
      />
    </el-row>
    <template #footer>
      <div class="dialog-footer">
        <el-button
          data-action="submit"
          type="primary"
          :loading="saving"
          :disabled="loading || !tables.length"
          @click="handleImportTable"
        >
          确 定
        </el-button>
        <el-button data-action="cancel" :disabled="saving" @click="visible = false">取 消</el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { listDbTable, importTable, getDataNames } from '@/api/tool/gen';
import { DbTableQuery, DbTableVO } from '@/api/tool/gen/types';
import { useLoading } from '@/hooks/async/useLoading';
import modal from '@/plugins/modal';

const total = ref(0);
const visible = ref(false);
const tables = ref<Array<string>>([]);
const dbTableList = ref<Array<DbTableVO>>([]);
const { loading, setLoading } = useLoading();
const { loading: saving, withLoading: withSaving } = useLoading();
let listRequestId = 0;
let dialogRequestId = 0;

const tableRef = ref<ElTableInstance>();

const queryParams = reactive<DbTableQuery>({
  pageNum: 1,
  pageSize: 10,
  dataName: '',
  tableName: '',
  tableComment: ''
});
const dataNameList = ref<Array<string>>([]);

const emit = defineEmits(['ok']);

/** 打开弹窗时重新加载可导入表，不保留上一次的筛选和选择。 */
const show = async (dataName: string) => {
  if (visible.value || saving.value) return;
  Object.assign(queryParams, { pageNum: 1, pageSize: 10, dataName: '', tableName: '', tableComment: '' });
  dataNameList.value = [];
  visible.value = true;
  setLoading(true);
  const requestId = ++dialogRequestId;
  try {
    const res = await getDataNames();
    if (requestId !== dialogRequestId || !visible.value) return;
    dataNameList.value = res.data;
    queryParams.dataName = dataNameList.value.includes(dataName) ? dataName : (dataNameList.value[0] ?? '');
    await getList();
  } finally {
    if (requestId === dialogRequestId) setLoading(false);
  }
};
/** 单击选择行 */
const clickRow = (row: DbTableVO) => {
  if (loading.value || saving.value) return;
  tableRef.value?.toggleRowSelection(row);
};
/** 多选框选中数据 */
const handleSelectionChange = (selection: DbTableVO[]) => {
  tables.value = selection.map(item => item.tableName);
};
/** 查询表数据 */
const getList = async () => {
  if (saving.value) return;
  const requestId = ++listRequestId;
  tables.value = [];
  tableRef.value?.clearSelection();
  dbTableList.value = [];
  total.value = 0;
  setLoading(true);
  try {
    if (!queryParams.dataName) return;
    const res = await listDbTable({ ...queryParams });
    // 切换数据源、翻页或关闭弹窗后，丢弃之前请求返回的旧列表。
    if (requestId !== listRequestId || !visible.value) return;
    dbTableList.value = res.data.rows;
    total.value = res.data.total;
  } finally {
    if (requestId === listRequestId) setLoading(false);
  }
};
/** 搜索按钮操作 */
const handleQuery = () => {
  queryParams.pageNum = 1;
  getList();
};
/** 重置按钮操作 */
const resetQuery = () => {
  if (saving.value) return;
  queryParams.tableName = '';
  queryParams.tableComment = '';
  handleQuery();
};
/** 导入按钮操作 */
const handleImportTable = async () => {
  if (saving.value || loading.value || !queryParams.dataName) return;
  const tableNames = tables.value.join(',');
  if (tableNames == '') {
    modal.msgError('请选择要导入的表');
    return;
  }
  await withSaving(async () => {
    const res = await importTable({ tables: tableNames, dataName: queryParams.dataName });
    if (res.code === 200) {
      modal.msgSuccess(res.msg ?? '');
      visible.value = false;
      emit('ok');
    }
  });
};

watch(visible, value => {
  if (value) return;
  dialogRequestId++;
  listRequestId++;
  tables.value = [];
  tableRef.value?.clearSelection();
  dbTableList.value = [];
  total.value = 0;
  setLoading(false);
});

onBeforeUnmount(() => {
  dialogRequestId++;
  listRequestId++;
});

defineExpose({
  show
});
</script>
