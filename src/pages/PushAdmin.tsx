import React, { useState } from 'react';
import { Send, Loader2, Play, BellOff, Trophy, Book, Info } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useStore } from '../hooks/useStore';
import { useToast } from '../hooks/useToast';
import { Button, Input, Label, Select } from '../components/ui';

export function PushAdmin({ store }: { store: ReturnType<typeof useStore> }) {
  const { currentUser } = store;
  const { toast } = useToast();

  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [type, setType] = useState('test_active');
  const [url, setUrl] = useState('/');
  const [isSending, setIsSending] = useState(false);

  const handleSendNotification = async () => {
    if (!title.trim() || !message.trim()) {
      toast({
        type: 'error',
        title: 'Missing fields',
        description: 'Title and message are required.',
      });
      return;
    }
    if (!currentUser?.organizationId) return;

    setIsSending(true);
    try {
      const { data: users, error: fetchError } = await supabase
        .from('profiles')
        .select('id')
        .eq('organization_id', currentUser.organizationId);
      if (fetchError) throw fetchError;

      if (!users || users.length === 0) {
        toast({
          type: 'error',
          title: 'No users found',
          description: 'There are no users in your workspace yet.',
        });
        setIsSending(false);
        return;
      }

      const userIds = users.map((u) => u.id);

      const notifs = userIds.map((uid) => ({
        user_id: uid,
        organization_id: currentUser.organizationId,
        type,
        title,
        message,
      }));

      const { error: insertError } = await supabase.from('notifications').insert(notifs);
      if (insertError) throw insertError;

      const { data: pushData, error: pushError } = await supabase.functions.invoke(
        'send-push',
        {
          body: { user_ids: userIds, title, body: message, type, url },
        },
      );
      if (pushError) throw pushError;

      toast({
        type: 'success',
        title: 'Sent',
        description: `${pushData?.sent || 0} delivered · ${pushData?.failed || 0} failed · ${userIds.length} total`,
      });

      setTitle('');
      setMessage('');
    } catch (err: any) {
      toast({
        type: 'error',
        title: 'Send failed',
        description: err.message || 'Could not send notification.',
      });
    } finally {
      setIsSending(false);
    }
  };

  const isValid = title.trim() && message.trim();
  const canSend = isValid && !isSending;

  return (
    <div className="max-w-2xl space-y-6 fade-in pb-24 sm:pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-[var(--color-border)] pb-5">
        <div>
          <h1 className="text-xl font-semibold text-[var(--color-text)] tracking-tight">
            Broadcast
          </h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1">
            Send a notification to everyone in your school.
          </p>
        </div>
        <div className="hidden sm:block">
          <Button onClick={handleSendNotification} disabled={!canSend}>
            {isSending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}
            Send
          </Button>
        </div>
      </div>

      {/* Info */}
      <div className="flex items-start gap-2.5 px-3 py-2.5 rounded-md bg-[var(--color-surface-1)] border border-[var(--color-border)]">
        <Info className="w-3.5 h-3.5 text-[var(--color-text-dim)] mt-0.5 shrink-0" />
        <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
          Reaches everyone in{' '}
          <span className="text-[var(--color-text)] font-medium">
            {currentUser?.organizationName || 'your workspace'}
          </span>
          . In-app and browser push notifications are sent.
        </p>
      </div>

      {/* Form */}
      <section className="surface p-5 space-y-4">
        <div>
          <Label htmlFor="title">Title</Label>
          <Input
            id="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Important announcement"
          />
        </div>

        <div>
          <Label htmlFor="message">Message</Label>
          <textarea
            id="message"
            className="input-field min-h-[120px] resize-y leading-relaxed"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="What do you want to tell everyone?"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Label>Type</Label>
            <Select
              value={type}
              onChange={setType}
              options={[
                {
                  value: 'test_active',
                  label: 'Test active',
                  icon: <Play className="w-3.5 h-3.5 text-[var(--color-success)]" />,
                },
                {
                  value: 'test_inactive',
                  label: 'Test closed',
                  icon: <BellOff className="w-3.5 h-3.5 text-[var(--color-warning)]" />,
                },
                {
                  value: 'graded',
                  label: 'Graded',
                  icon: <Trophy className="w-3.5 h-3.5 text-[var(--color-text)]" />,
                },
                {
                  value: 'new_submission',
                  label: 'New submission',
                  icon: <Book className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />,
                },
                {
                  value: 'info',
                  label: 'Information',
                  icon: <Info className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />,
                },
              ]}
            />
          </div>

          <div>
            <Label htmlFor="url">Click URL</Label>
            <Input
              id="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="/dashboard"
              className="font-mono text-xs"
            />
          </div>
        </div>
      </section>

      {/* Mobile sticky send bar */}
      <div className="sm:hidden fixed bottom-[60px] left-0 right-0 z-30 px-4 py-3 bg-[var(--color-bg)]/95 backdrop-blur border-t border-[var(--color-border)]">
        <Button
          onClick={handleSendNotification}
          disabled={!canSend}
          className="w-full justify-center"
        >
          {isSending ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Send className="w-3.5 h-3.5" />
          )}
          Send broadcast
        </Button>
      </div>
    </div>
  );
}
