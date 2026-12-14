import { useState, type FormEvent } from 'react';
import { Alert, Badge, Button, Checkbox, Group, Modal, PasswordInput, Select, Stack, Text, TextInput } from '@mantine/core';
import { IconArrowLeft, IconPlus, IconTrash } from '@tabler/icons-react';
import { api, errorMessage, isLoopback, modelTarget, type ModelConfig, type ModelInput, type Protocol } from './api';

const blank: ModelInput = { name: '', protocol: 'openai', baseUrl: '', model: '', supportsImages: false };

interface Props {
  providers: ModelConfig[];
  onSaved: (provider: ModelConfig) => void;
  onRemoved: (id: string) => void;
  onClose: () => void;
}

export function ModelSettings({ providers, onSaved, onRemoved, onClose }: Props) {
  const [input, setInput] = useState<ModelInput | null>(providers.length ? null : blank);
  const [editing, setEditing] = useState<ModelConfig | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [success, setSuccess] = useState('');

  function edit(provider?: ModelConfig) {
    setEditing(provider ?? null);
    setInput(provider ? { name: provider.name, protocol: provider.protocol, baseUrl: provider.baseUrl, model: provider.model, supportsImages: provider.supportsImages } : blank);
    setMessage('');
    setSuccess('');
  }

  async function run(operation: () => Promise<void>) {
    setBusy(true);
    setMessage('');
    setSuccess('');
    try {
      await operation();
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!input) return;
    void run(async () => {
      const provider = await api<ModelConfig>(editing ? `providers/${editing.id}` : 'providers', {
        method: editing ? 'PUT' : 'POST',
        body: input,
      });
      onSaved(provider);
      setInput(null);
      setSuccess(`已保存 ${provider.name}。`);
    });
  }

  function test(provider: ModelConfig) {
    return run(async () => {
      await api('test', { method: 'POST', body: modelTarget(provider) });
      setSuccess(`${provider.name} 连接成功。`);
    });
  }

  function remove(provider: ModelConfig) {
    if (!window.confirm(`删除「${provider.name}」及其本地 API 密钥？`)) return;
    void run(async () => {
      await api(`providers/${provider.id}`, { method: 'DELETE' });
      onRemoved(provider.id);
    });
  }

  return (
    <Modal opened onClose={onClose} closeOnClickOutside={!busy} closeOnEscape={!busy} withCloseButton={!busy} title="模型设置" centered size="lg">
      <Stack gap="md">
        {message && <Alert color="red" role="alert">{message}</Alert>}
        {success && <Alert color="teal" role="status">{success}</Alert>}
        {input ? (
          <form onSubmit={save}>
            <Stack gap="sm">
              <TextInput required label="配置名称" value={input.name} maxLength={100}
                onChange={(event) => setInput({ ...input, name: event.currentTarget.value })} placeholder="例如 本机 Ollama" />
              <Select allowDeselect={false} label="API 协议" value={input.protocol} data={[
                { value: 'openai', label: 'OpenAI 兼容 Chat Completions' },
                { value: 'anthropic', label: 'Anthropic Messages' },
              ]} onChange={(protocol) => protocol && setInput({ ...input, protocol: protocol as Protocol })} />
              <TextInput required label="API 基础地址" value={input.baseUrl} maxLength={2048} type="url"
                onChange={(event) => setInput({ ...input, baseUrl: event.currentTarget.value })}
                placeholder={input.protocol === 'anthropic' ? 'https://api.anthropic.com/v1' : 'http://127.0.0.1:11434/v1'} />
              <TextInput required label="模型 ID" value={input.model} maxLength={300}
                onChange={(event) => setInput({ ...input, model: event.currentTarget.value })} placeholder="填写服务端提供的完整 ID" />
              <Checkbox label="支持图像输入" checked={input.supportsImages}
                onChange={(event) => setInput({ ...input, supportsImages: event.currentTarget.checked })} />
              <PasswordInput label="API 密钥" value={input.apiKey ?? ''} autoComplete="new-password" maxLength={4096}
                description={editing?.hasKey ? '留空沿用原密钥。修改地址或协议时需要重新输入。' : '本机模型服务允许匿名访问时可以留空。'}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  setInput({ ...input, apiKey: value || undefined });
                }} />
              {editing?.hasKey && <Button variant="subtle" color="gray" size="compact-xs" w="fit-content"
                onClick={() => setInput({ ...input, apiKey: '' })}>
                {input.apiKey === '' ? '保存后将清除原密钥' : '清除原密钥'}
              </Button>}
              <Group justify="space-between" mt="xs">
                <Button variant="subtle" color="gray" leftSection={<IconArrowLeft size={15} />} disabled={busy} onClick={() => {
                  setInput(null);
                  setMessage('');
                }}>返回列表</Button>
                <Button type="submit" loading={busy}>保存配置</Button>
              </Group>
            </Stack>
          </form>
        ) : (
          <>
            <Text size="sm" c="dimmed">连接测试会向对应地址发送一条固定短句。API 密钥保存在本机。</Text>
            {providers.map((provider) => (
              <Stack className="provider-entry" key={provider.id} gap="xs">
                <Group justify="space-between">
                  <Text fw={650}>{provider.name}</Text>
                  <Badge variant="light" color={isLoopback(provider.baseUrl) ? 'teal' : 'orange'}>
                    {isLoopback(provider.baseUrl) ? '本机' : '非本机'}
                  </Badge>
                </Group>
                <Text size="xs" c="dimmed" className="wrap-anywhere">{provider.model} · {provider.baseUrl}</Text>
                <Group gap={6}>
                  <Button size="compact-xs" variant="light" disabled={busy} onClick={() => test(provider)}>测试连接</Button>
                  <Button size="compact-xs" variant="subtle" disabled={busy} onClick={() => edit(provider)}>编辑</Button>
                  <Button size="compact-xs" variant="subtle" color="red" disabled={busy}
                    leftSection={<IconTrash size={13} />} onClick={() => remove(provider)}>删除</Button>
                </Group>
              </Stack>
            ))}
            <Button variant="light" leftSection={<IconPlus size={16} />} disabled={busy} onClick={() => edit()}>添加模型</Button>
          </>
        )}
      </Stack>
    </Modal>
  );
}
