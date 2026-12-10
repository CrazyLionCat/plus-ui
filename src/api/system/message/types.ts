/** 消息记录视图对象 */
export interface MessageVO {
  /** 消息 ID */
  messageId: string | number;
  /** 消息分组：system、notice 或 workflow */
  category: string;
  /** 消息类型 */
  type: string;
  /** 消息来源 */
  source: string;
  /** 消息标题 */
  title: string;
  /** 消息摘要 */
  message: string;
  /** 消息详细内容 */
  content?: string | null;
  /** 消息扩展数据 */
  data?: unknown;
  /** 前端跳转路径 */
  path?: string | null;
  /** 消息创建时间 */
  createTime?: string | null;
}

/** 当前用户的未读消息盒子 */
export interface MessageBoxVO {
  /** 系统消息未读总数 */
  systemCount: number;
  /** 通知公告未读总数 */
  noticeCount: number;
  /** 工作流消息未读总数 */
  workflowCount: number;
  /** 系统消息列表 */
  systemList: MessageVO[];
  /** 通知公告消息列表 */
  noticeList: MessageVO[];
  /** 工作流消息列表 */
  workflowList: MessageVO[];
}

/** 消息记录的分页查询条件 */
export interface MessageHistoryQuery {
  pageNum: number;
  pageSize: number;
  /** 消息分组：system、notice 或 workflow */
  category: string;
  /** 0 为未读，1 为已读，不传则查询全部 */
  readStatus?: 0 | 1;
}

/** 当前用户收到的消息及其阅读状态 */
export interface MessageHistoryVO extends MessageVO {
  /** 0 为未读，1 为已读 */
  readStatus: 0 | 1;
}
