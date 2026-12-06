export type FileDiffRow = {
  readonly old: number | null;
  readonly cur: number | null;
  readonly type: 'ctx' | 'del' | 'add';
  readonly text: string;
};

export type FileDiffOptions = {
  readonly file?: string | undefined;
  readonly rows?: ReadonlyArray<FileDiffRow> | undefined;
  readonly className?: string | undefined;
};

export const defaultFileDiffRows: ReadonlyArray<FileDiffRow> = [
  { old: 12, cur: 12, type: 'ctx', text: 'export function getToken() {' },
  { old: 13, cur: null, type: 'del', text: '  return localStorage.token;' },
  { old: null, cur: 13, type: 'add', text: '  const t = cookies.get("session");' },
  { old: null, cur: 14, type: 'add', text: '  if (!t) throw new Error("no session");' },
  { old: null, cur: 15, type: 'add', text: '  return t;' },
  { old: 14, cur: 16, type: 'ctx', text: '}' },
];
export const defaultFileDiffName = 'src/auth.ts';

export const diffStats = (rows: ReadonlyArray<FileDiffRow>) => ({
  added: rows.filter((row) => row.type === 'add').length,
  removed: rows.filter((row) => row.type === 'del').length,
});
export const diffSign = (type: FileDiffRow['type']) => ({ add: '+', del: '-', ctx: '' })[type];
