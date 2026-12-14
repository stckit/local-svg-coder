import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { ActionIcon, Badge, Button, Group, Text, useComputedColorScheme, useMantineColorScheme } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconArrowBackUp, IconArrowForwardUp, IconBraces, IconCode, IconEye, IconFilePlus, IconFolderOpen, IconMoon, IconSun, IconVector } from '@tabler/icons-react';
import { Allotment } from 'allotment';
import { Editor, type EditorHandle } from '../../components/Editor';
import { Preview } from '../../components/Preview';
import { ExportMenu } from '../../components/ExportMenu';
import { applyRanges, type SourceRange } from '../../lib/svg-ai';
import { parseSvg, planAttributeEdits, planElementRemovals } from '../../lib/svg-dom';
import { findElementRangeByPath, formatXml } from '../../lib/svg-utils';
import { AiPanel, type Proposal } from '../models/AiPanel';
import { ModelSettings } from '../models/ModelSettings';
import { api, errorMessage, type ModelConfig } from '../models/api';
import { blankSvg, loadDraft, saveDraft, type DraftData } from './draft';
import { ProposalDialog } from './ProposalDialog';

export function Workspace() {
  const [draft, setDraft] = useState(loadDraft);
  const [savedLocally, setSavedLocally] = useState(true);
  const [documentId, setDocumentId] = useState(0);
  const [selection, setSelection] = useState<string>();
  const [providers, setProviders] = useState<ModelConfig[]>([]);
  const [providerError, setProviderError] = useState('');
  const [chosenProvider, setChosenProvider] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [reference, setReference] = useState<File>();
  const importAttempt = useRef(0);
  const editor = useRef<EditorHandle>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const savedFile = useRef<DraftData | null>(null);
  const compact = useMediaQuery('(max-width: 720px)');
  const scheme = useComputedColorScheme('dark');
  const { setColorScheme } = useMantineColorScheme();
  const editorTheme = scheme === 'dark' ? 'vs-dark' : 'light';
  const providerId = providers.some(({ id }) => id === chosenProvider) ? chosenProvider : providers[0]?.id ?? '';
  const stale = Boolean(proposal && (proposal.source !== draft.svg || proposal.documentId !== documentId));

  useEffect(() => {
    try {
      saveDraft(draft);
      setSavedLocally(true);
    } catch {
      setSavedLocally(false);
    }
  }, [draft]);

  const fetchProviders = useCallback(async () => {
    try {
      setProviders(await api<ModelConfig[]>('providers'));
      setProviderError('');
    } catch (error) {
      setProviderError(errorMessage(error));
    }
  }, []);
  useEffect(() => { void fetchProviders(); }, [fetchProviders]);

  function changeSource(svg: string) {
    setDraft((current) => current.svg === svg ? current : { ...current, svg });
  }

  function selectPath(path: string | null) {
    setSelection(path ?? undefined);
    if (!path) return editor.current?.clearSelection();
    const range = findElementRangeByPath(draft.svg, path);
    if (range) editor.current?.selectRange(range.startLine, range.startCol, range.endLine, range.endCol);
  }

  function applyEdits(ranges: SourceRange[]) {
    const next = applyRanges(draft.svg, ranges);
    if (next !== draft.svg && !editor.current?.applyEdits(draft.svg, ranges)) changeSource(next);
    return next;
  }

  function replaceSource(svg: string) {
    applyEdits([{ start: 0, end: draft.svg.length, replacement: svg }]);
  }

  function deleteSelected() {
    if (!selection) return;
    const plan = planElementRemovals(draft.svg, [{ selector: selection }]);
    if (plan.available && plan.ranges.length) {
      applyEdits(plan.ranges);
      setSelection(undefined);
    }
  }

  function editAttributes(path: string, attributes: Record<string, string | null>) {
    const plan = planAttributeEdits(draft.svg, Object.entries(attributes).map(([name, value]) => ({ selector: path, name, value })));
    if (!plan.available || plan.outcomes.some(({ status }) => status !== 'applied')) return null;
    return applyEdits(plan.ranges);
  }

  function replaceDocument(next: DraftData, fileBacked: boolean) {
    const saved = savedFile.current;
    if ((next.svg !== draft.svg || next.name !== draft.name) &&
      (saved?.svg !== draft.svg || saved.name !== draft.name) &&
      !window.confirm('替换当前草稿？如需保留，请先导出为 SVG 文件。')) return false;
    importAttempt.current += 1;
    setReference(undefined);
    savedFile.current = fileBacked ? next : null;
    setDraft(next);
    setDocumentId((id) => id + 1);
    setSelection(undefined);
    setProposal(null);
    return true;
  }

  async function openFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const attempt = ++importAttempt.current;
    try {
      if (file.type !== 'image/svg+xml' && !/\.svg$/i.test(file.name)) {
        throw new Error('请选择 SVG 文件。图像请在 AI 助手中点击「添加参考图」。');
      }
      const svg = await file.text();
      if (attempt !== importAttempt.current) return;
      if (parseSvg(svg)?.documentElement.localName !== 'svg') throw new Error('请选择有效的 SVG 文件。');
      replaceDocument({ name: file.name, svg }, true);
    } catch (error) {
      if (attempt === importAttempt.current) notifications.show({ color: 'red', message: errorMessage(error) });
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([draft.svg], { type: 'image/svg+xml;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = draft.name.replace(/\.svg$/i, '') + '.svg';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    savedFile.current = draft;
  }

  function format() {
    try {
      if (!parseSvg(draft.svg)) throw new Error('请先修正 SVG 语法。');
      replaceSource(formatXml(draft.svg));
    } catch (error) {
      notifications.show({ color: 'red', message: errorMessage(error) });
    }
  }

  return (
    <div className="workspace">
      <header className="topbar">
        <Group gap={9} wrap="nowrap" className="brand">
          <div className="brand-mark"><IconVector size={20} stroke={1.7} /></div>
          <Text fw={720} size="sm">Local SVG Coder</Text>
        </Group>
        <Group className="file-actions" gap="xs" wrap="nowrap">
          <input type="file" ref={fileInput} accept=".svg,image/svg+xml" aria-label="导入 SVG" hidden onChange={openFile} />
          <Button variant="subtle" color="gray" size="compact-sm" leftSection={<IconFilePlus size={16} />}
            onClick={() => replaceDocument({ name: '未命名.svg', svg: blankSvg }, false)}>新建</Button>
          <Button variant="subtle" color="gray" size="compact-sm" leftSection={<IconFolderOpen size={16} />}
            onClick={() => fileInput.current?.click()}>导入</Button>
          <ExportMenu svg={draft.svg} fileName={draft.name.replace(/\.svg$/i, '')} codeName={draft.name} onDownload={download} />
        </Group>
        <Group className="session-status" gap={8} wrap="nowrap">
          <Badge variant="dot" color="teal" size="sm">本地工作台</Badge>
          <ActionIcon aria-label="切换明暗主题" variant="subtle" color="gray"
            onClick={() => setColorScheme(scheme === 'dark' ? 'light' : 'dark')}>
            {scheme === 'dark' ? <IconSun size={17} /> : <IconMoon size={17} />}
          </ActionIcon>
        </Group>
      </header>
      <main className="workbench">
        <div className="editor-area">
          <Allotment vertical={compact}>
            <Allotment.Pane minSize={210} preferredSize="45%">
              <section className="pane" aria-label="SVG 源码">
                <Group className="panel-title" justify="space-between" wrap="nowrap">
                  <Group gap={8} className="file-label" wrap="nowrap">
                    <IconCode size={16} /><Text fw={650} size="sm" truncate title={draft.name}>{draft.name}</Text>
                  </Group>
                  <Group gap={2} wrap="nowrap">
                    <ActionIcon title="格式化 SVG" aria-label="格式化 SVG" variant="subtle" color="gray" size="sm" onClick={format}><IconBraces size={16} /></ActionIcon>
                    <ActionIcon title="撤销" aria-label="撤销" variant="subtle" color="gray" size="sm" onClick={() => editor.current?.undo()}><IconArrowBackUp size={16} /></ActionIcon>
                    <ActionIcon title="重做" aria-label="重做" variant="subtle" color="gray" size="sm" onClick={() => editor.current?.redo()}><IconArrowForwardUp size={16} /></ActionIcon>
                  </Group>
                </Group>
                <div className="monaco-pane">
                  <Editor key={documentId} ref={editor} value={draft.svg} onChange={changeSource} readOnly={false} theme={editorTheme}
                    onCursorElement={(_, __, path) => setSelection(path && !/^\/svg\[\d+\]$/.test(path) ? path : undefined)} />
                </div>
              </section>
            </Allotment.Pane>
            <Allotment.Pane minSize={210}>
              <section className="pane" aria-label="实时预览">
                <Group className="panel-title" gap={8} wrap="nowrap"><IconEye size={16} /><Text fw={650} size="sm">实时预览</Text></Group>
                <div className="preview-pane">
                  <Preview key={documentId} svgCode={draft.svg} reference={reference} selectedXPath={selection} editable onElementSelect={selectPath}
                    onEditElement={editAttributes} onDeleteElement={deleteSelected}
                    onUndo={() => editor.current?.undo()} onRedo={() => editor.current?.redo()} />
                </div>
              </section>
            </Allotment.Pane>
          </Allotment>
        </div>
        <AiPanel providers={providers} providerId={providerId} onSelect={setChosenProvider}
          onSettings={() => setSettingsOpen(true)} source={draft.svg} documentId={documentId}
          pendingProposal={Boolean(proposal)} loadError={providerError} retry={fetchProviders} onProposal={setProposal} />
      </main>
      <footer className="statusbar">
        <span>SVG · UTF-8</span>
        <span role="status" className={savedLocally ? '' : 'save-error'}>
          {savedLocally ? '草稿已保存在此浏览器' : '浏览器无法保存草稿，请导出 SVG'}
        </span>
      </footer>
      {settingsOpen && <ModelSettings providers={providers} onClose={() => setSettingsOpen(false)}
        onSaved={(saved) => {
          setProviders((list) => list.some(({ id }) => id === saved.id)
            ? list.map((item) => item.id === saved.id ? saved : item)
            : [...list, saved]);
          setChosenProvider(saved.id);
        }}
        onRemoved={(id) => setProviders((list) => list.filter((item) => item.id !== id))} />}
      {proposal && <ProposalDialog proposal={proposal} stale={stale} theme={editorTheme}
        onClose={() => setProposal(null)} onApply={() => {
          if (stale) return;
          replaceSource(proposal.svg);
          if (proposal.reference) setReference(proposal.reference);
          setSelection(undefined);
          setProposal(null);
        }} />}
    </div>
  );
}
