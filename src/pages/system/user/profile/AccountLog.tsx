import { ProTable, type ProColumns } from '@ant-design/pro-components';
import { Tag } from 'antd';
import type { LoginInfoVO } from '@/api/monitor/logininfo/types';
import type { OperLogVO } from '@/api/monitor/operlog/types';
import { listMyLoginInfo } from '@/api/monitor/logininfo';
import { listMyOperLog } from '@/api/monitor/operlog';
import DeviceValue from '@/components/common/DeviceValue';
import { toPageQuery, toTableData } from '@/utils/ruoyi';
export default function AccountLog({ login = false }: { login?: boolean }) {
  const columns: ProColumns<LoginInfoVO | OperLogVO>[] = [
    { title: '时间', dataIndex: login ? 'loginTime' : 'operTime', width: 170 },
    { title: login ? '登录信息' : '操作模块', dataIndex: login ? 'msg' : 'title' },
    {
      title: '状态',
      dataIndex: 'status',
      width: 76,
      render: (_, row) => (String(row.status) === '0' ? <Tag color="green">成功</Tag> : <Tag color="red">失败</Tag>)
    },
    { title: 'IP 地址', dataIndex: login ? 'ipaddr' : 'operIp' },
    { title: '地点', dataIndex: login ? 'loginLocation' : 'operLocation' },
    { title: '系统', render: (_, row) => <DeviceValue value={row.os} /> },
    { title: '浏览器', render: (_, row) => <DeviceValue browser value={row.browser} /> }
  ];
  if (!login)
    columns.push(
      { title: '请求地址', dataIndex: 'operUrl', ellipsis: true },
      { title: '耗时 (ms)', dataIndex: 'costTime' }
    );
  return (
    <ProTable<LoginInfoVO | OperLogVO>
      rowKey={login ? 'infoId' : 'operId'}
      search={false}
      columns={columns}
      scroll={{ x: login ? 950 : 1200 }}
      pagination={{ defaultPageSize: 10, showSizeChanger: true }}
      request={async params =>
        login
          ? toTableData(await listMyLoginInfo(toPageQuery(params)))
          : toTableData(await listMyOperLog(toPageQuery(params)))
      }
    />
  );
}
