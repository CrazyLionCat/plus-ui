import { PageContainer } from '@ant-design/pro-components';
import { history, useLocation } from '@umijs/max';
import { useSize } from 'ahooks';
import { Button, Modal, Table, type TableColumnsType, Result, Descriptions, message, Space, Tag } from 'antd';
import { type MouseEvent, useEffect, useMemo, useState } from 'react';
import type { RoleVO } from '@/api/system/role/types';
import type { UserVO } from '@/api/system/user/types';
import { getAuthRole, updateAuthRole } from '@/api/system/user';
const scopes = [
  '—',
  '全部数据权限',
  '自定数据权限',
  '本部门数据权限',
  '本部门及以下数据权限',
  '仅本人数据权限',
  '部门及以下或本人数据权限'
];
function getUserId(pathname: string) {
  return pathname.split('/').filter(Boolean).at(-1) || '';
}

function isSelectionControl(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    !!target.closest('button,a,input,.ant-checkbox-wrapper,.ant-table-selection-column')
  );
}

export default function UserAuthRolePage() {
  const location = useLocation();
  return (
    <PageContainer title="分配角色">
      <RoleAssignment
        key={location.pathname}
        userId={getUserId(location.pathname)}
        onClose={() => history.push('/system/user')}
      />
    </PageContainer>
  );
}
export function RoleAssignment({
  dialog = false,
  userId,
  onClose
}: {
  dialog?: boolean;
  userId: string;
  onClose: (saved?: boolean) => void;
}) {
  const viewport = useSize(document.documentElement);
  const height = viewport?.height ?? window.innerHeight;
  const reserve = (viewport?.width ?? window.innerWidth) < 576 ? 475 : 410;
  const pageSize = dialog ? Math.max(1, Math.min(10, Math.floor((height - reserve) / 42))) : 10;
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<UserVO>();
  const [roles, setRoles] = useState<RoleVO[]>([]);
  const [roleIds, setRoleIds] = useState<Array<string | number>>([]);

  useEffect(() => {
    const loadAuthRole = async () => {
      setFailed(false);
      setLoading(true);
      try {
        const res = await getAuthRole(userId);
        setUser(res.data.user);
        setRoles(res.data.roles || []);
        setRoleIds((res.data.roles || []).filter(role => role.flag).map(role => role.roleId));
      } catch {
        setFailed(true);
      } finally {
        setLoading(false);
      }
    };
    loadAuthRole();
    // userId 来自路由参数 变化时需重新加载
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [userId, retry]);

  const columns: TableColumnsType<RoleVO> = useMemo(
    () => [
      { title: '角色名称', dataIndex: 'roleName', ellipsis: true },
      { title: '权限字符', dataIndex: 'roleKey', ellipsis: true },
      {
        title: '状态',
        dataIndex: 'status',
        align: 'center',
        width: 100,
        render: (_, row) => (
          <Tag color={row.status === '0' ? 'green' : 'red'}>{row.status === '0' ? '正常' : '停用'}</Tag>
        )
      },
      {
        title: '数据范围',
        dataIndex: 'dataScope',
        width: 180,
        ellipsis: true,
        render: value => scopes[Number(value)] || '—'
      },
      { title: '备注', dataIndex: 'remark', ellipsis: true, render: value => value || '—' }
    ],
    []
  );

  const changed = roles.some(role => !!role.flag !== roleIds.includes(role.roleId));
  const submit = async () => {
    if (!roleIds.length) {
      message.warning('请至少选择一个角色');
      return;
    }
    setSaving(true);
    try {
      await updateAuthRole({ userId, roleIds: roleIds.join(',') });
      message.success('授权成功');
      onClose(true);
    } finally {
      setSaving(false);
    }
  };

  const toggleRole = (record: RoleVO, event: MouseEvent) => {
    if (saving || record.status !== '0' || !record.roleId || isSelectionControl(event.target)) {
      return;
    }
    setRoleIds(prev =>
      prev.includes(record.roleId) ? prev.filter(roleId => roleId !== record.roleId) : [...prev, record.roleId]
    );
  };

  const footer = (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
      <span aria-live="polite">{!loading && !failed && '已选 ' + roleIds.length + ' 个角色'}</span>
      <Space>
        <Button disabled={saving} onClick={() => onClose()}>
          取消
        </Button>
        <Button
          type="primary"
          disabled={loading || failed || !roleIds.length || !changed}
          loading={saving}
          onClick={submit}
        >
          确定
        </Button>
      </Space>
    </div>
  );
  const content = (
    <>
      <Descriptions
        bordered
        size="small"
        column={{ xs: 1, sm: 2 }}
        style={{ marginBottom: 16 }}
        items={[
          { key: 'nickName', label: '用户昵称', children: user?.nickName },
          { key: 'userName', label: '登录账号', children: user?.userName }
        ]}
      />
      {failed ? (
        <Result
          status="error"
          title="角色加载失败"
          extra={<Button onClick={() => setRetry(value => value + 1)}>重试</Button>}
        />
      ) : (
        <Table<RoleVO>
          bordered
          size="small"
          loading={loading}
          rowKey="roleId"
          columns={columns}
          scroll={{ x: 760 }}
          dataSource={roles}

          pagination={{
            ...(dialog ? { pageSize } : { defaultPageSize: 10 }),
            hideOnSinglePage: true,
            showSizeChanger: !dialog,
            responsive: true,
            showTotal: count => '共 ' + count + ' 条'
          }}
          rowSelection={{
            selectedRowKeys: roleIds,
            getCheckboxProps: record => ({ disabled: saving || record.status !== '0' }),
            onChange: keys => setRoleIds(keys as Array<string | number>)
          }}
          onRow={record => ({
            onClick: event => toggleRole(record, event),
            style: record.status === '0' ? { cursor: 'pointer' } : undefined
          })}
        />
      )}
    </>
  );
  if (!dialog)
    return (
      <>
        {content}
        {footer}
      </>
    );
  return (
    <Modal
      open
      centered
      title="分配角色"
      width="min(920px, calc(100vw - 32px))"
      mask={{ closable: false }}
      keyboard={!saving}
      closable={!saving}
      onCancel={() => onClose()}
      footer={footer}
      styles={{ body: { paddingTop: 6 } }}
    >
      {content}
    </Modal>
  );
}
