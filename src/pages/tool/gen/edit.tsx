import { ArrowLeftOutlined, SaveOutlined } from '@ant-design/icons';
import { PageContainer } from '@ant-design/pro-components';
import { history, useLocation } from '@umijs/max';
import { useRequest } from 'ahooks';
import { Modal, Button, Card, Form, message, Space, Spin, Tabs } from 'antd';
import { useEffect, useState } from 'react';
import type { DictTypeVO } from '@/api/system/dict/type/types';
import type { MenuVO } from '@/api/system/menu/types';
import type { DbColumnVO, DbTableVO } from '@/api/tool/gen/types';
import { optionselect } from '@/api/system/dict/type';
import { listMenu } from '@/api/system/menu';
import { getGenTable, updateGenTable } from '@/api/tool/gen';
import { handleTree } from '@/utils/ruoyi';
import BasicInfoForm from './components/BasicInfoForm';
import ColumnInfoTable from './components/ColumnInfoTable';
import {
  resolveColumnName,
  resolveJavaFields,
  sortableJavaTypes,
  isValidJavaField,
  isStatusColumn,
  normalizeGenColumn,
  normalizeStringArray
} from './components/genConfig';
import GenInfoForm from './components/GenInfoForm';

function getTableId(pathname: string) {
  return pathname.split('/').filter(Boolean).at(-1) || '';
}

function withDefaults(info: DbTableVO): DbTableVO {
  return {
    ...info,
    enableExport: info.enableExport ?? true,
    enableStatus: info.enableStatus ?? false,
    statusField: info.statusField ?? '',
    enableUnique: info.enableUnique ?? false,
    uniqueFields: normalizeStringArray(info.uniqueFields),
    enableSort: info.enableSort ?? false,
    sortField: info.sortField ?? '',
    frontendType: info.frontendType || 'react',
    treeRootValue: info.treeRootValue ?? '0',
    treeAncestorsField: info.treeAncestorsField ?? '',
    treeOrderField: info.treeOrderField ?? ''
  };
}

export default function ToolGenEditPage() {
  const location = useLocation();
  const tableId = getTableId(location.pathname);
  const pageNum = new URLSearchParams(location.search).get('pageNum') || '1';
  const [form] = Form.useForm<DbTableVO>();
  const [tableInfo, setTableInfo] = useState<Partial<DbTableVO>>({});
  const [dirty, setDirty] = useState(false);
  const [columns, setColumns] = useState<DbColumnVO[]>([]);
  const [dictOptions, setDictOptions] = useState<DictTypeVO[]>([]);
  const [menuOptions, setMenuOptions] = useState<MenuVO[]>([]);
  const [activeTab, setActiveTab] = useState('columnInfo');

  const backToList = () => history.push(`/tool/gen?pageNum=${pageNum}&t=${Date.now()}`);

  const { loading, runAsync: loadGenConfig } = useRequest(
    async (nextTableId: string) => {
      const [detailRes, dictRes, menuRes] = await Promise.all([getGenTable(nextTableId), optionselect(), listMenu()]);
      return { detail: detailRes.data, dicts: dictRes.data || [], menus: menuRes.data || [] };
    },
    {
      manual: true,
      onSuccess: ({ detail, dicts, menus }) => {
        const info = withDefaults(detail.info || {});
        const rows = detail.rows || [];
        for (const key of [
          'treeCode',
          'treeName',
          'treeParentCode',
          'treeAncestorsField',
          'treeOrderField',
          'statusField',
          'sortField'
        ] as const)
          info[key] = resolveColumnName(rows, info[key]);
        info.uniqueFields = info.uniqueFields?.map(name => resolveColumnName(rows, name));
        setDirty(false);
        setTableInfo(info);
        setColumns((detail.rows || []).map(normalizeGenColumn));
        setDictOptions(dicts);
        setMenuOptions(handleTree<MenuVO>(menus, 'menuId'));
        form.setFieldsValue(info);
      }
    }
  );
  const { loading: submitLoading, runAsync: submitGenConfig } = useRequest(updateGenTable, { manual: true });

  useEffect(() => {
    if (!tableId) return;
    loadGenConfig(tableId);
  }, [loadGenConfig, tableId]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  const submitForm = async () => {
    const values = await form.validateFields();
    const fields = columns.map(column => column.javaField?.trim() || '');
    const invalid = columns.find((_, i) => !isValidJavaField(fields[i]) || fields.indexOf(fields[i]) !== i);
    if (invalid) {
      setActiveTab('columnInfo');
      message.warning('请检查字段 ' + invalid.columnName + ' 的 Java 属性，不能为空、重复、关键字或非法标识符');
      return;
    }
    if (values.enableStatus && !columns.some(col => col.columnName === values.statusField && isStatusColumn(col))) {
      message.warning('请选择有效的状态字段');
      return;
    }
    if (
      values.enableSort &&
      !columns.some(col => col.columnName === values.sortField && sortableJavaTypes.includes(col.javaType || ''))
    ) {
      message.warning('请选择有效的排序字段');
      return;
    }
    const normalizedColumns = columns.map(column =>
      normalizeGenColumn({ ...column, javaField: column.javaField?.trim() })
    );
    const params = {
      treeCode: values.treeCode,
      treeName: values.treeName,
      treeParentCode: values.treeParentCode,
      parentMenuId: values.parentMenuId,
      enableExport: values.enableExport,
      enableStatus: values.enableStatus,
      statusField: values.enableStatus ? resolveJavaFields(normalizedColumns, [values.statusField || ''])[0] : '',
      enableUnique: values.enableUnique,
      uniqueFields: values.enableUnique ? resolveJavaFields(normalizedColumns, values.uniqueFields || []) : [],
      enableSort: values.enableSort,
      sortField: values.enableSort ? resolveJavaFields(normalizedColumns, [values.sortField || ''])[0] : '',
      treeRootValue: values.treeRootValue,
      treeAncestors: values.treeAncestorsField,
      treeOrderField: values.treeOrderField
    };
    await submitGenConfig({ ...tableInfo, ...values, ...params, tableId, columns: normalizedColumns, params });
    setDirty(false);
    message.success('操作成功');
    backToList();
  };

  return (
    <PageContainer title="修改生成配置">
      <Spin spinning={loading}>
        <Card>
          <Form onValuesChange={() => setDirty(true)} form={form} layout="vertical">
            <Tabs
              activeKey={activeTab}
              onChange={setActiveTab}
              items={[
                {
                  key: 'basic',
                  forceRender: true,
                  label: '基本信息',
                  children: <BasicInfoForm />
                },
                {
                  key: 'columnInfo',
                  label: '字段信息',
                  children: (
                    <ColumnInfoTable
                      columns={columns}
                      dictOptions={dictOptions}
                      onChange={next => {
                        setDirty(true);
                        setColumns(next);
                      }}
                    />
                  )
                },
                {
                  key: 'genInfo',
                  forceRender: true,
                  label: '生成信息',
                  children: <GenInfoForm form={form} columns={columns} menuOptions={menuOptions} />
                }
              ]}
            />
          </Form>

          <Space style={{ display: 'flex', justifyContent: 'center', marginTop: 16 }}>
            <Button type="primary" icon={<SaveOutlined />} loading={submitLoading} onClick={submitForm}>
              提交
            </Button>
            <Button
              icon={<ArrowLeftOutlined />}
              onClick={() =>
                dirty ? Modal.confirm({ title: '有未保存的修改，确认放弃并返回？', onOk: backToList }) : backToList()
              }
            >
              返回
            </Button>
          </Space>
        </Card>
      </Spin>
    </PageContainer>
  );
}
