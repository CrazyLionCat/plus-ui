import type { DbColumnVO } from '@/api/tool/gen/types';

export const javaTypeOptions = [
  'Long',
  'String',
  'Integer',
  'Double',
  'Float',
  'BigDecimal',
  'LocalDateTime',
  'Boolean'
].map(item => ({ label: item, value: item }));

export const queryTypeOptions = [
  { label: '=', value: 'EQ' },
  { label: '!=', value: 'NE' },
  { label: '>', value: 'GT' },
  { label: '>=', value: 'GE' },
  { label: '<', value: 'LT' },
  { label: '<=', value: 'LE' },
  { label: 'LIKE', value: 'LIKE' },
  { label: 'BETWEEN', value: 'BETWEEN' }
];

export const htmlTypeOptions = [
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

export const dictHtmlTypes = ['select', 'radio', 'checkbox', 'switch'];
export const sortableJavaTypes = ['Integer', 'Long', 'Double', 'Float', 'BigDecimal', 'LocalDateTime'];

export function normalizeStringArray(value?: string | string[]) {
  if (Array.isArray(value)) return value;
  if (!value) return [];
  return String(value).split(',').filter(Boolean);
}

export function normalizeGenColumn(column: DbColumnVO) {
  if (!dictHtmlTypes.includes(column.htmlType || '')) {
    return { ...column, dictType: '' };
  }
  return column;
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

export function resolveColumnName(columns: DbColumnVO[], name?: string) {
  return (
    columns.find(column => column.columnName === name)?.columnName ||
    columns.find(column => column.javaField === name)?.columnName ||
    name ||
    ''
  );
}
export function resolveJavaFields(columns: DbColumnVO[], names: string[]) {
  return columns
    .filter(column => names.includes(column.columnName || ''))
    .map(column => column.javaField?.trim() || '');
}
