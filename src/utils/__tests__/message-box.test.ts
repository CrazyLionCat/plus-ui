import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useNoticeStore } from '../../store/modules/notice';

const { getMessageBox } = vi.hoisted(() => ({ getMessageBox: vi.fn() }));
vi.mock('@/api/system/message', () => ({ getMessageBox }));
vi.mock('@/utils/request', () => ({ default: vi.fn() }));
vi.mock('@/utils/auth', () => ({ getToken: () => 'token' }));
vi.mock('element-plus', () => ({ ElNotification: vi.fn() }));

const message = (id: number) => ({
  messageId: id,
  category: 'system',
  type: 'message',
  source: 'backend',
  title: '消息',
  message: '提醒'
});

beforeEach(() => {
  setActivePinia(createPinia());
  getMessageBox.mockReset();
  vi.stubGlobal('window', { addEventListener: vi.fn() });
  vi.stubGlobal('document', { addEventListener: vi.fn(), visibilityState: 'visible' });
  vi.stubEnv('VITE_APP_MESSAGE_ENABLED', 'true');
});

vi.mock('@/store/modules/user', () => ({ useUserStore: () => ({ userId: '42' }) }));

const box = (start = 1) => ({
  data: {
    systemList: Array.from({ length: 101 }, (_, i) => message(start + i)),
    noticeList: Array.from({ length: 101 }, (_, i) => ({ ...message(1000 + i), category: 'notice' })),
    workflowList: Array.from({ length: 101 }, (_, i) => ({ ...message(2000 + i), category: 'workflow' }))
  }
});

describe('近期消息阅读状态', () => {
  beforeEach(() => {
    const values = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value)
    });
  });

  it('每类只维护前 100 条，第 101 条没有阅读状态', async () => {
    const { initMessageBox } = await import('../push');
    getMessageBox.mockResolvedValue(box());
    await initMessageBox();
    const store = useNoticeStore();
    expect(store.unreadCount).toBe(300);
    expect(store.recent.get('100')).toBe(false);
    expect(store.recent.has('101')).toBe(false);
    store.markReadBatch(['100', 100, 1000, 101]);
    expect(store.counts).toEqual({ system: 99, notice: 99, workflow: 100 });
    expect(JSON.parse(localStorage.getItem('message:read:42')!)).toEqual(['100', '1000']);
  });

  it('刷新后按用户恢复，清理移出近期范围的旧 ID', async () => {
    const { initMessageBox } = await import('../push');
    getMessageBox.mockResolvedValue(box());
    await initMessageBox();
    useNoticeStore().markReadBatch([100, 99]);
    setActivePinia(createPinia());
    getMessageBox.mockResolvedValue(box(0));
    await initMessageBox();
    const store = useNoticeStore();
    expect(store.recent.get('99')).toBe(true);
    expect(store.recent.has('100')).toBe(false);
    expect(JSON.parse(localStorage.getItem('message:read:42')!)).toEqual(['99']);
    store.syncRecent('43', store.state.notices);
    expect(store.recent.get('99')).toBe(false);
  });

  it('同步期间标记已读，禁用本地存储仍可保留会话状态', async () => {
    vi.stubGlobal('localStorage', undefined);
    const { initMessageBox } = await import('../push');
    getMessageBox.mockResolvedValue(box());
    await initMessageBox();
    const syncing = initMessageBox();
    useNoticeStore().markReadBatch([1]);
    await syncing;
    expect(useNoticeStore().recent.get('1')).toBe(true);
  });
});
