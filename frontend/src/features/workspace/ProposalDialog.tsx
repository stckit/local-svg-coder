import { DiffEditor } from '@monaco-editor/react';
import { Alert, Button, Group, Modal } from '@mantine/core';
import { useLayoutEffect, useRef } from 'react';
import type { editor } from 'monaco-editor';
import { MONACO_HOST_CLASS } from '../../lib/monaco';
import type { Proposal } from '../models/AiPanel';

export function ProposalDialog({ proposal, stale, theme, onApply, onClose }: {
  proposal: Proposal;
  stale: boolean;
  theme: string;
  onApply: () => void;
  onClose: () => void;
}) {
  const diffEditor = useRef<editor.IStandaloneDiffEditor | null>(null);

  useLayoutEffect(() => () => {
    const instance = diffEditor.current;
    const models = instance?.getModel();
    // Detach before releasing models so pending diff calculations can cancel safely.
    instance?.setModel(null);
    models?.original.dispose();
    models?.modified.dispose();
    diffEditor.current = null;
  }, []);

  return (
    <Modal opened onClose={onClose} title="查看 AI 修改差异" size="xl" centered>
      {stale && <Alert color="orange" mb="sm">发送后已修改或切换文档。请基于当前文档重新生成建议。</Alert>}
      <div className="diff-host">
        <DiffEditor original={proposal.source} modified={proposal.svg} language="xml" theme={theme}
          keepCurrentOriginalModel keepCurrentModifiedModel onMount={(instance) => { diffEditor.current = instance; }}
          className={MONACO_HOST_CLASS} options={{
            readOnly: true,
            renderSideBySide: false,
            automaticLayout: true,
            // Monaco's word highlighter leaves its delayed task unhandled when the diff closes.
            occurrencesHighlight: 'off',
          }} />
      </div>
      <Group justify="flex-end" mt="md">
        <Button variant="default" onClick={onClose}>舍弃建议</Button>
        <Button disabled={stale} onClick={onApply}>应用修改</Button>
      </Group>
    </Modal>
  );
}
