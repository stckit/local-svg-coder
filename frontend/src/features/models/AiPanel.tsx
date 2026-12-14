import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Alert, Badge, Button, Checkbox, Code, Group, NativeSelect, Stack, Text, Textarea } from '@mantine/core';
import { IconArrowUp, IconPhoto, IconSettings, IconSparkles } from '@tabler/icons-react';
import { parseSvg } from '../../lib/svg-dom';
import { loadRaster, rasterAccept, useFileUrl } from '../../lib/raster-image';
import { encodeReference } from './reference-image';
import { api, errorMessage, isLoopback, modelTarget, type ModelConfig } from './api';

export type Proposal = { source: string; svg: string; documentId: number; reference?: File };

interface Props {
  providers: ModelConfig[];
  providerId: string;
  onSelect: (id: string) => void;
  onSettings: () => void;
  onProposal: (proposal: Proposal) => void;
  source: string;
  documentId: number;
  pendingProposal: boolean;
  loadError: string;
  retry: () => void;
}

export function AiPanel({ providers, providerId, onSelect, onSettings, onProposal, source, documentId, pendingProposal, loadError, retry }: Props) {
  const [prompt, setPrompt] = useState('');
  const [includeSvg, setIncludeSvg] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState('');
  const [problem, setProblem] = useState('');
  const [reference, setReference] = useState<{ file: File; image: HTMLImageElement }>();
  const [loadingImage, setLoadingImage] = useState(false);
  const referenceUrl = useFileUrl(reference?.file);
  const fileInput = useRef<HTMLInputElement>(null);
  const imageAttempt = useRef(0);
  const active = useRef<AbortController | null>(null);
  const provider = providers.find(({ id }) => providerId === id);

  useEffect(() => {
    setReference(undefined);
    setLoadingImage(false);
    setBusy(false);
    return () => {
      imageAttempt.current += 1;
      active.current?.abort();
      active.current = null;
    };
  }, [documentId]);

  async function selectImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    const attempt = ++imageAttempt.current;
    setProblem('');
    setLoadingImage(true);
    try {
      const image = await loadRaster(file);
      if (attempt === imageAttempt.current) setReference({ file, image });
    } catch (error) {
      if (attempt === imageAttempt.current) setProblem(errorMessage(error));
    } finally {
      if (attempt === imageAttempt.current) setLoadingImage(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!provider || !prompt.trim() || active.current || pendingProposal || loadingImage ||
      (reference && !provider.supportsImages)) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setReply('');
    setProblem('');
    try {
      const { text } = await api<{ text: string }>('generate', {
        method: 'POST',
        signal: controller.signal,
        body: {
          ...modelTarget(provider),
          prompt: prompt.trim(),
          ...(includeSvg ? { svg: source } : {}),
          ...(reference ? { image: encodeReference(reference.image) } : {}),
        },
      });
      if (controller.signal.aborted) return;
      const code = /(?:^|\n)[ 	]*```svg[ 	]*\r?\n([\s\S]*?)\r?\n[ 	]*```/i.exec(text)?.[1];
      const standalone = /^\s*(?:<\?xml[^?]*\?>\s*)?<svg[\s>]/i.test(text) ? text : null;
      const svg = (code ?? standalone)?.trim();
      if (svg && parseSvg(svg)?.documentElement.localName === 'svg') {
        if (svg === source.trim() && !reference) setReply('模型返回了相同的 SVG。');
        else {
          onProposal({ source, svg, documentId, reference: reference?.file });
          setReply(reference ? '临摹结果已生成，可以查看并应用。' : '修改建议已生成，可以查看差异。');
        }
      } else {
        if (svg) setProblem('模型返回的 SVG 语法有误。');
        setReply(text);
      }
    } catch (error) {
      if (!controller.signal.aborted) setProblem(errorMessage(error));
    } finally {
      if (active.current === controller) {
        active.current = null;
        setBusy(false);
      }
    }
  }

  const local = provider && isLoopback(provider.baseUrl);
  return (
    <aside className="ai-panel" aria-label="AI 助手">
      <Group className="panel-title" justify="space-between" wrap="nowrap">
        <Group gap={8} wrap="nowrap"><IconSparkles size={16} /><Text fw={650} size="sm">AI 助手</Text></Group>
        <Button variant="subtle" color="gray" size="compact-xs" leftSection={<IconSettings size={15} />} onClick={onSettings}>模型设置</Button>
      </Group>
      <Stack className="ai-content" gap="md">
        {loadError && <Alert color="red" role="alert">{loadError} <Button size="compact-xs" variant="subtle" onClick={retry}>重试</Button></Alert>}
        {providers.length > 0 ? (
          <>
            <NativeSelect label="当前模型" value={providerId} disabled={busy} onChange={(event) => onSelect(event.currentTarget.value)}
              data={providers.map(({ id, name }) => ({ value: id, label: name }))} />
            {provider && (
              <Stack gap={5}>
                <Group gap={6}>
                  <Badge size="xs" variant="light" color={local ? 'teal' : 'orange'}>{local ? '本机 API' : '非本机 API'}</Badge>
                  <Text size="xs" c="dimmed" className="wrap-anywhere">{provider.model}</Text>
                </Group>
                <Code className="wrap-anywhere" fz="xs">{provider.baseUrl}</Code>
                <Text size="xs" c="dimmed">
                  {reference
                    ? (local ? '发送时，参考图和指令将交给此本机服务。' : '发送时，参考图和指令将离开本机并交给此地址。')
                    : (local ? '发送时，当前指令将交给此本机服务。' : '发送时，当前指令将离开本机并交给此地址。')}
                </Text>
              </Stack>
            )}
          </>
        ) : (
          <Stack className="model-empty" gap="xs">
            <Text fw={650} size="sm">添加自己的模型</Text>
            <Text size="sm" c="dimmed">填写实际使用的 API 地址和模型 ID。</Text>
            <Button variant="light" size="xs" w="fit-content" onClick={onSettings}>添加模型</Button>
          </Stack>
        )}
        {problem && <Alert color="red" role="alert">{problem}</Alert>}
        {reply && <Text className="ai-reply" size="sm" role="status">{reply}</Text>}
      </Stack>
      <form className="ai-composer" onSubmit={submit}>
        <Stack gap="sm">
          <input type="file" ref={fileInput} accept={rasterAccept} aria-label="AI 参考图文件" hidden onChange={selectImage} />
          {reference && (
            <Group gap="xs" wrap="nowrap">
              {referenceUrl && <img className="ai-reference-thumbnail" src={referenceUrl} alt="AI 参考图" />}
              <Text size="xs" truncate flex={1} title={reference.file.name}>{reference.file.name}</Text>
              <Button variant="subtle" size="compact-xs" disabled={busy || loadingImage}
                onClick={() => setReference(undefined)}>移除参考图</Button>
            </Group>
          )}
          {reference && !provider && (
            <Text size="xs" c="dimmed">请添加支持图像输入的模型以发送参考图。</Text>
          )}
          {provider && !provider.supportsImages && (
            <Text size="xs" c="dimmed">看图临摹需要在模型设置中启用「支持图像输入」。</Text>
          )}
          <Textarea label="编辑指令" placeholder={reference ? '例如：保留轮廓和主色，临摹为 SVG' : '例如：把背景改成透明'} value={prompt}
            maxLength={16000} rows={4} disabled={busy}
            onChange={(event) => setPrompt(event.currentTarget.value)} />
          <Checkbox label="同时发送当前 SVG 源码" checked={includeSvg} disabled={busy}
            onChange={(event) => setIncludeSvg(event.currentTarget.checked)} />
          <Group justify="space-between" wrap="nowrap">
            <Button size="sm" variant="light" loading={loadingImage} leftSection={<IconPhoto size={16} />}
              disabled={busy} onClick={() => fileInput.current?.click()}>
              {reference ? '更换参考图' : '添加参考图'}
            </Button>
            {busy ? <Button variant="light" onClick={() => {
              active.current?.abort();
              setReply('已停止等待模型。');
            }}>停止</Button> :
              <Button type="submit" disabled={!provider || !prompt.trim() || pendingProposal || loadingImage || Boolean(reference && !provider.supportsImages)}
                leftSection={<IconArrowUp size={16} />}>发送</Button>}
          </Group>
        </Stack>
      </form>
    </aside>
  );
}
