import {
  AppleOutlined,
  AndroidOutlined,
  WindowsOutlined,
  ChromeOutlined,
  GlobalOutlined,
  DesktopOutlined
} from '@ant-design/icons';
import { Space, Tooltip } from 'antd';
export default function DeviceValue({ value, browser = false }: { value?: string; browser?: boolean }) {
  if (!value || value === 'Unknown') return '-';
  const Icon = browser
    ? /chrome/i.test(value)
      ? ChromeOutlined
      : GlobalOutlined
    : /windows/i.test(value)
      ? WindowsOutlined
      : /android/i.test(value)
        ? AndroidOutlined
        : /mac|ios/i.test(value)
          ? AppleOutlined
          : DesktopOutlined;
  return (
    <Tooltip title={value}>
      <Space size={5}>
        <Icon />
        <span
          style={{
            display: 'block',
            maxWidth: 100,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap'
          }}
        >
          {value}
        </span>
      </Space>
    </Tooltip>
  );
}
