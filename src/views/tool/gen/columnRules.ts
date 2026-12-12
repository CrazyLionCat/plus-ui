export const scenes = [
  { key: 'isInsert', label: '新增' },
  { key: 'isEdit', label: '编辑' },
  { key: 'isList', label: '列表' },
  { key: 'isQuery', label: '查询' }
] as const;

export const htmlTypes = [
  { label: '文本框', value: 'input' },
  { label: '数字输入', value: 'inputNumber' },
  { label: '文本域', value: 'textarea' },
  { label: '下拉框', value: 'select' },
  { label: '单选框', value: 'radio' },
  { label: '复选框', value: 'checkbox' },
  { label: '开关', value: 'switch' },
  { label: '日期控件', value: 'datetime' },
  { label: '图片上传', value: 'imageUpload' },
  { label: '文件上传', value: 'fileUpload' },
  { label: '富文本控件', value: 'editor' }
];

export const queryTypes = [
  { label: '等于（=）', value: 'EQ' },
  { label: '不等于（!=）', value: 'NE' },
  { label: '大于（>）', value: 'GT' },
  { label: '大于等于（>=）', value: 'GE' },
  { label: '小于（<）', value: 'LT' },
  { label: '小于等于（<=）', value: 'LE' },
  { label: '模糊查询（LIKE）', value: 'LIKE' },
  { label: '范围查询（BETWEEN）', value: 'BETWEEN' }
];

export const sortableTypes = ['Integer', 'Long', 'Double', 'Float', 'BigDecimal', 'LocalDateTime'];
export interface ColumnEditorDraft {
  columnComment: string;
  javaField: string;
  javaType: string;
  htmlType: string;
  queryType: string;
  dictType: string;
  scenes: string[];
  required: boolean;
  unique: boolean;
  sort: boolean;
}
export interface ColumnEditorItem {
  column: import('@/api/tool/gen/types').DbColumnVO;
  draft: ColumnEditorDraft;
}

const javaKeywords = new Set([
  'abstract',
  'assert',
  'boolean',
  'break',
  'byte',
  'case',
  'catch',
  'char',
  'class',
  'const',
  'continue',
  'default',
  'do',
  'double',
  'else',
  'enum',
  'extends',
  'final',
  'finally',
  'float',
  'for',
  'goto',
  'if',
  'implements',
  'import',
  'instanceof',
  'int',
  'interface',
  'long',
  'native',
  'new',
  'package',
  'private',
  'protected',
  'public',
  'return',
  'short',
  'static',
  'strictfp',
  'super',
  'switch',
  'synchronized',
  'this',
  'throw',
  'throws',
  'transient',
  'try',
  'void',
  'volatile',
  'while',
  'true',
  'false',
  'null',
  '_'
]);

export const isValidJavaField = (value: string) => /^[A-Za-z_$][\w$]*$/.test(value) && !javaKeywords.has(value);
export const isEnabled = (value: unknown) => value === '1' || value === 1 || value === true;
export const isStatusColumn = (column: { javaType?: string }) =>
  ['String', 'Integer', 'Long', 'Boolean'].includes(column.javaType ?? '');
export const supportsDictionary = (htmlType?: string) =>
  ['select', 'radio', 'checkbox', 'switch'].includes(htmlType ?? '');
