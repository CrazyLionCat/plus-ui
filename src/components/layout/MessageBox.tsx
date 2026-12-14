import { MessageFilled, FullscreenOutlined, ArrowRightOutlined } from '@ant-design/icons';
import { history } from '@umijs/max';
import { useBoolean, useRequest } from 'ahooks';
import {
  Badge,
  Button,
  Empty,
  Pagination,
  Modal,
  Popover,
  Space,
  Spin,
  Tabs,
  Tooltip,
  Typography,
  message
} from 'antd';
import { useEffect, useRef, useMemo, useState } from 'react';
import { getMessageList } from '@/api/system/message';
import { useAppStore } from '@/stores/appStore';
import { useNoticeStore, type NoticeItem } from '@/stores/noticeStore';
import { markMessageRead, markMessageReadBatch } from '@/utils/messageRead';
import { resolveOssContent } from '@/utils/ossContent';
import { initMessageBox } from '@/utils/push';
import { isHttp } from '@/utils/ruoyi';
import { sanitizeHtml } from '@/utils/sanitize';

type MessageCategory = 'system' | 'notice' | 'workflow';

interface MessageBoxProps {
  userId?: string | number;
}

const categoryMeta: Record<MessageCategory, { label: string; empty: string }> = {
  system: { label: '系统', empty: '暂无未读系统消息' },
  notice: { label: '通知', empty: '暂无未读通知公告消息' },
  workflow: { label: '工作', empty: '暂无未读工作流消息' }
};

function formatTime(value?: string) {
  if (!value) return '';
  const time = new Date(value);
  if (Number.isNaN(time.getTime())) return value;
  return time.toLocaleString();
}

function MessageRow({
  item,
  read,
  onRead,
  onNavigate
}: {
  item: NoticeItem;
  read?: boolean;
  onRead: () => void;
  onNavigate: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [overflow, setOverflow] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { data: html } = useRequest(
    async () => {
      if (!item.content) return '';
      try {
        return sanitizeHtml(await resolveOssContent(item.content));
      } catch {
        return sanitizeHtml(item.content);
      }
    },
    { refreshDeps: [item.content] }
  );
  useEffect(() => {
    const el = ref.current;
    if (!el || expanded) return;
    const check = () =>
      setOverflow(
        Array.from(el.children).some(
          node => node.scrollHeight > node.clientHeight + 1 || node.scrollWidth > node.clientWidth + 1
        )
      );
    const observer = new ResizeObserver(check);
    observer.observe(el);
    const changes = new MutationObserver(check);
    changes.observe(el, { childList: true, subtree: true, characterData: true });
    el.addEventListener('load', check, true);
    check();
    return () => {
      observer.disconnect();
      changes.disconnect();
      el.removeEventListener('load', check, true);
    };
  }, [expanded]);
  return (
    <article className="message-record">
      <header>
        <strong>{item.title || '消息'}</strong>
        {read !== undefined && <small className={read ? '' : 'unread'}>{read ? '已读' : '● 未读'}</small>}
        {(overflow || expanded) && (
          <Button type="link" size="small" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? '收起' : '展开'}
          </Button>
        )}
        {item.path && (
          <Button type="link" size="small" onClick={onNavigate}>
            查看详情
            <ArrowRightOutlined />
          </Button>
        )}
      </header>
      <div ref={ref} className={expanded ? 'record-body' : 'record-body clipped'}>
        <div>{item.message}</div>
        {html && <div dangerouslySetInnerHTML={{ __html: html }} />}
      </div>
      <footer>
        {item.time || formatTime(item.createTime)}
        {read === false && (
          <Button type="link" size="small" onClick={onRead}>
            标记已读
          </Button>
        )}
      </footer>
    </article>
  );
}
export default function MessageBox({ userId }: MessageBoxProps) {
  const [open, { set: setOpen, setFalse: closePopover }] = useBoolean(false);
  const [tooltipOpen, { set: setTooltipOpen, setFalse: closeTooltip }] = useBoolean(false);
  const [activeKey, setActiveKey] = useState<MessageCategory>('system');
  const motion = useAppStore(state => state.layoutSettings.messageMotion);
  const [expanded, setExpanded] = useState(false);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const items = useNoticeStore(state => state.notices);

  const markRead = useNoticeStore(state => state.markRead);
  const markReadBatch = useNoticeStore(state => state.markReadBatch);

  const {
    loading,
    error,
    run: loadMessages
  } = useRequest(initMessageBox, {
    manual: true,
    onError: error => {
      message.error((error as Error).message || '加载消息失败');
    }
  });

  const unreadCount = items.filter(item => !item.read).length;
  const grouped = useMemo(
    () => ({
      system: items.filter(item => !item.read && item.category === 'system'),
      notice: items.filter(item => !item.read && item.category === 'notice'),
      workflow: items.filter(item => !item.read && item.category === 'workflow')
    }),
    [items]
  );

  const latest = items.find(item => item.category === activeKey)?.messageId;
  const archive = useRequest(
    async () => {
      const { data } = await getMessageList({ category: activeKey, pageNum: page, pageSize: size });
      return { ...data, category: activeKey, page, size };
    },
    {
      ready: expanded,
      refreshDeps: [page, size, activeKey, latest, userId],
      onSuccess: data => {
        const last = Math.max(1, Math.ceil(data.total / size));
        if (page > last) setPage(last);
      }
    }
  );
  const result = archive.data;
  const rows = result?.category === activeKey && result.page === page && result.size === size ? result.rows : [];
  const recent = new Map(items.map(item => [String(item.messageId), item.read]));
  const currentItems: NoticeItem[] = expanded
    ? rows.map(item => ({ ...item, category: activeKey, read: recent.get(String(item.messageId)) ?? false }))
    : grouped[activeKey];

  const readMessage = (item: NoticeItem, navigate = false) => {
    if (recent.get(String(item.messageId)) === false) {
      markMessageRead(userId, item.messageId);
      markRead(item.messageId);
    }
    if (navigate && item.path) {
      setExpanded(false);
      closePopover();
      if (isHttp(item.path)) {
        window.open(item.path, '_blank', 'noopener,noreferrer');
        return;
      }
      history.push(item.path);
    }
  };

  const readAll = () => {
    markMessageReadBatch(
      userId,
      grouped[activeKey].map(item => item.messageId)
    );
    markReadBatch(grouped[activeKey].map(item => item.messageId));
  };

  const label = unreadCount ? '消息盒子，' + unreadCount + ' 条未读' : '消息盒子';
  const busy = expanded ? archive.loading : loading;
  const failed = expanded ? archive.error : error;
  const content = (
    <div className={expanded ? 'message-panel history-panel' : 'message-panel'}>
      <header>
        <Typography.Text strong>{expanded ? '消息记录' : '消息盒子'}</Typography.Text>
        {!expanded && (
          <Space size={4}>
            <Button type="link" size="small" disabled={!currentItems.length} onClick={readAll}>
              当前列表已读
            </Button>
            <Tooltip title="展开消息盒子">
              <Button
                type="link"
                size="small"
                aria-label="展开消息盒子"
                icon={<FullscreenOutlined />}
                onClick={() => {
                  closePopover();
                  setPage(1);
                  setSize(10);
                  setExpanded(true);
                }}
              />
            </Tooltip>
          </Space>
        )}
      </header>
      <Tabs
        activeKey={activeKey}
        onChange={key => {
          setPage(1);
          setActiveKey(key as MessageCategory);
        }}
        items={(Object.keys(categoryMeta) as MessageCategory[]).map(key => ({
          key,
          label: (
            <Space size={4}>
              {categoryMeta[key].label}
              <Badge size="small" count={grouped[key].length} />
            </Space>
          )
        }))}
      />
      <div className="message-records" key={activeKey + page + ':' + size}>
        <Spin spinning={busy}>
          {failed ? (
            <Empty description="消息加载失败">
              <Button type="link" onClick={() => (expanded ? archive.refresh() : loadMessages())}>
                重新加载
              </Button>
            </Empty>
          ) : currentItems.length ? (
            currentItems.map(item => (
              <MessageRow
                key={item.messageId}
                item={item}
                read={recent.get(String(item.messageId))}
                onRead={() => readMessage(item)}
                onNavigate={() => readMessage(item, true)}
              />
            ))
          ) : (
            !busy && (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  expanded ? '暂无' + categoryMeta[activeKey].label + '消息记录' : categoryMeta[activeKey].empty
                }
              />
            )
          )}
        </Spin>
      </div>
      {expanded && !failed && !!result?.total && (
        <Pagination
          size="small"
          align="end"
          total={result.total}
          current={page}
          pageSize={size}
          showSizeChanger
          showTotal={total => '共 ' + total + ' 条'}
          onChange={(next, count) => {
            setPage(size === count ? next : 1);
            setSize(count);
          }}
        />
      )}
    </div>
  );
  return (
    <>
      <Popover
        open={open}
        destroyOnHidden
        onOpenChange={next => {
          setOpen(next);
          if (next) {
            closeTooltip();
            loadMessages();
          }
        }}
        placement="bottomRight"
        trigger="click"
        content={!expanded && content}
        styles={{ root: { width: 'min(300px,94vw)' } }}
        arrow={{ pointAtCenter: true }}
      >
        <Tooltip title={label} open={tooltipOpen && !open && !expanded} onOpenChange={setTooltipOpen}>
          <Badge className="message-box-badge" count={unreadCount} size="small" offset={[-4, 5]}>
            <Button
              aria-label={label}
              aria-expanded={open || expanded}
              type="text"
              className={
                'layout-action-button message-box-trigger ' +
                (unreadCount ? 'has-unread message-motion-' + (open || expanded ? 'off' : motion) : '')
              }
              icon={<MessageFilled />}
            />
          </Badge>
        </Tooltip>
      </Popover>
      <Modal
        title="消息盒子"
        open={expanded}
        className="message-history-dialog"
        width="min(760px,94vw)"
        centered
        destroyOnHidden
        footer={null}
        onCancel={() => setExpanded(false)}
      >
        {expanded && content}
      </Modal>
    </>
  );
}
