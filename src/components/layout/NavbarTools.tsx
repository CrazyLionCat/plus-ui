import {
  SearchOutlined,
  MoonOutlined,
  SunOutlined,
  SettingOutlined,
  QuestionCircleFilled,
  GithubOutlined,
  FullscreenOutlined,
  FullscreenExitOutlined
} from '@ant-design/icons';
import { Button, Popover, theme } from 'antd';
import { useState, useEffect } from 'react';
import screenfull from 'screenfull';
import { useAppStore } from '@/stores/appStore';
import MenuSearch from './MenuSearch';
import './navbar-tools.less';
export default function NavbarTools() {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState(false);
  const [full, setFull] = useState(false);
  const { token } = theme.useToken();
  const {
    layoutSettings: { darkMode },
    appLocale,
    componentSize,
    setComponentSize,
    setAppLocale,
    patchLayoutSettings,
    setSettingsOpen
  } = useAppStore();
  useEffect(() => {
    if (!screenfull.isEnabled) return;
    const update = () => setFull(screenfull.isFullscreen);
    update();
    screenfull.on('change', update);
    return () => screenfull.off('change', update);
  }, []);
  const panel = (
    <div
      className="navbar-tools-panel"
      style={
        { '--tool-fill': token.colorFillQuaternary, '--tool-border': token.colorBorderSecondary } as React.CSSProperties
      }
    >
      <div className="tool-grid">
        <Button
          type="text"
          icon={<SearchOutlined />}
          onClick={() => {
            setOpen(false);
            setSearch(true);
          }}
        >
          搜索
        </Button>
        <Button
          type="text"
          icon={darkMode ? <SunOutlined /> : <MoonOutlined />}
          onClick={() => patchLayoutSettings({ darkMode: !darkMode })}
        >
          {darkMode ? '浅色主题' : '深色主题'}
        </Button>
        <Button
          type="text"
          icon={<QuestionCircleFilled />}
          href="https://plus-doc.dromara.org/"
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => setOpen(false)}
        >
          帮助文档
        </Button>
        <Button
          type="text"
          icon={full ? <FullscreenExitOutlined /> : <FullscreenOutlined />}
          disabled={!screenfull.isEnabled}
          onClick={() => {
            setOpen(false);
            void screenfull.toggle();
          }}
        >
          {full ? '退出全屏' : '全屏'}
        </Button>
      </div>
      <div className="tool-preference">
        语言
        <div>
          {(['zh_CN', 'en_US'] as const).map((v, i) => (
            <Button
              key={v}
              type={appLocale === v ? 'primary' : 'default'}
              aria-pressed={appLocale === v}
              onClick={() => setAppLocale(v)}
            >
              {['中文', 'English'][i]}
            </Button>
          ))}
        </div>
      </div>
      <div className="tool-preference">
        显示密度
        <div>
          {(['large', 'middle', 'small'] as const).map((v, i) => (
            <Button
              key={v}
              type={componentSize === v ? 'primary' : 'default'}
              aria-pressed={componentSize === v}
              onClick={() => setComponentSize(v)}
            >
              {['宽松', '标准', '紧凑'][i]}
            </Button>
          ))}
        </div>
      </div>
      <div className="tools-footer">
        <Button
          type="text"
          href="https://gitee.com/dromara/RuoYi-Vue-Plus"
          target="_blank"
          rel="noopener noreferrer"
          icon={<GithubOutlined />}
          onClick={() => setOpen(false)}
        >
          源码
        </Button>
        <Button
          type="text"
          icon={<SettingOutlined />}
          onClick={() => {
            setOpen(false);
            setSettingsOpen(true);
          }}
        >
          主题设置
        </Button>
      </div>
    </div>
  );
  return (
    <>
      <Popover
        open={open}
        onOpenChange={setOpen}
        trigger="click"
        placement="bottomRight"
        arrow={{ pointAtCenter: true }}
        content={panel}
        styles={{ root: { width: 'min(288px,94vw)' } }}
      >
        <Button
          type="text"
          className="layout-action-button navbar-tools-trigger"
          aria-label="工具箱"
          aria-expanded={open}
          icon={
            <span className="anticon" aria-hidden="true">
              <svg width="1em" height="1em" viewBox="0 0 18 18" fill="currentColor">
                <path d="M1 1h4v4H1zM7 1h4v4H7zM13 1h4v4h-4zM1 7h4v4H1zM7 7h4v4H7zM13 7h4v4h-4zM1 13h4v4H1zM7 13h4v4H7zM13 13h4v4h-4z" />
              </svg>
            </span>
          }
        />
      </Popover>
      <MenuSearch open={search} closeModal={() => setSearch(false)} />
    </>
  );
}
