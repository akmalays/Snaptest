import React, { useState } from 'react';
import { Send, Users, Loader2, Play, BellOff, Trophy, Book, Info } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useStore } from '../hooks/useStore';
import { useToast } from '../hooks/useToast';
import { Card, Button, Input, Label, Select } from '../components/ui';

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
      toast({ type: 'error', title: 'Missing Fields', description: 'Title and message are required.' });
      return;
    }
    if (!currentUser?.schoolId) return;
    
    setIsSending(true);
    try {
      // 1. Fetch all users in the admin's school
      const { data: users, error: fetchError } = await supabase
        .from('profiles')
        .select('id')
        .eq('school_id', currentUser.schoolId);

      if (fetchError) throw fetchError;
      
      if (!users || users.length === 0) {
        toast({
          type: 'error',
          title: 'No users found',
          description: 'There are no users in your school to notify.',
        });
        setIsSending(false);
        return;
      }

      const userIds = users.map(u => u.id);

      // 2. Save notifications to database for in-app display
      const notifs = userIds.map(uid => ({
        user_id: uid,
        school_id: currentUser.schoolId,
        type,
        title,
        message,
      }));
      
      const { error: insertError } = await supabase.from('notifications').insert(notifs);
      if (insertError) throw insertError;

      // 3. Send Web Push Notification via Edge Function
      const { data: pushData, error: pushError } = await supabase.functions.invoke('send-push', {
        body: {
          user_ids: userIds,
          title,
          body: message,
          type,
          url,
        }
      });

      if (pushError) throw pushError;

      toast({
        type: 'success',
        title: 'Notifications Sent',
        description: `Delivered to ${pushData?.sent || 0} active devices. Failed: ${pushData?.failed || 0} out of ${userIds.length} users.`,
      });

      // Reset form
      setTitle('');
      setMessage('');
    } catch (err: any) {
      console.error('Error sending notification:', err);
      toast({
        type: 'error',
        title: 'Failed to send',
        description: err.message || 'An error occurred while sending the notification.',
      });
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Broadcast Notifications</h1>
          <p className="text-[var(--color-text-secondary)] text-sm">Send announcements to all students in your school.</p>
        </div>
        <Button onClick={handleSendNotification} disabled={isSending || !title || !message} className="sm:shrink-0 w-full sm:w-auto">
          {isSending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
          Broadcast Message
        </Button>
      </div>

      <div className="bg-amber-500/10 border border-amber-500/20 p-4 rounded-2xl flex items-start gap-4">
        <div className="p-2 bg-amber-500/20 rounded-lg">
          <Users className="w-4 h-4 text-amber-500" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-bold text-white">Target Audience</p>
          <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
            This message will be sent to all active students and admins in <span className="text-amber-400 font-bold">{currentUser?.schoolName}</span>. Both in-app and browser push notifications will be triggered.
          </p>
        </div>
      </div>

      <Card className="p-6 border-white/5 bg-white/[0.01] space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <Label>Notification Title</Label>
            <Input 
              placeholder="e.g., Important System Update" 
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Click Action URL (Optional)</Label>
            <Input 
              placeholder="e.g., /dashboard" 
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label>Notification Type (Icon)</Label>
          <Select 
            value={type}
            onChange={setType}
            options={[
              { value: 'test_active', label: 'Test Active', icon: <Play className="w-4 h-4 text-emerald-400" /> },
              { value: 'test_inactive', label: 'Test Inactive', icon: <BellOff className="w-4 h-4 text-red-400" /> },
              { value: 'graded', label: 'Graded', icon: <Trophy className="w-4 h-4 text-amber-400" /> },
              { value: 'new_submission', label: 'New Submission', icon: <Book className="w-4 h-4 text-blue-400" /> },
              { value: 'info', label: 'Information', icon: <Info className="w-4 h-4 text-purple-400" /> },
            ]}
          />
        </div>

        <div className="space-y-2">
          <Label>Message Body</Label>
          <textarea 
            className="w-full h-32 p-3 rounded-xl border border-white/5 bg-white/[0.02] text-sm text-white placeholder:text-[var(--color-text-dim)] focus:outline-none focus:ring-1 focus:ring-[var(--color-accent-blue)]/30 resize-none"
            placeholder="Type the content of your notification here..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </div>
      </Card>
    </div>
  );
}
