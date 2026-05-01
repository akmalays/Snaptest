import React, { useState } from 'react';
import { useStore } from '../hooks/useStore';
import { useToast } from '../hooks/useToast';
import { Button, Card, Input, Label } from '../components/ui';
import { supabase } from '../lib/supabase';
import { 
  User, 
  Lock, 
  ShieldCheck, 
  Save, 
  Loader2,
  AlertCircle,
  School,
  Copy,
  Zap
} from 'lucide-react';

export function SettingsPage({ store }: { store: ReturnType<typeof useStore> }) {
  const { currentUser, refreshProfile } = store;
  const { toast } = useToast();
  
  // Profile State
  const [fullName, setFullName] = useState(currentUser?.name || '');
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);

  // Password State
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setIsUpdatingProfile(true);

    try {
      const { error } = await supabase
        .from('profiles')
        .update({ full_name: fullName })
        .eq('id', currentUser.id);

      if (error) throw error;

      await refreshProfile();
      toast({
        type: 'success',
        title: 'Profile Updated',
        description: 'Your name has been successfully changed.'
      });
    } catch (err: any) {
      toast({
        type: 'error',
        title: 'Update Failed',
        description: err.message
      });
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast({
        type: 'error',
        title: 'Match Error',
        description: 'Passwords do not match.'
      });
      return;
    }

    if (newPassword.length < 6) {
      toast({
        type: 'error',
        title: 'Weak Password',
        description: 'Password must be at least 6 characters.'
      });
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (error) throw error;

      setNewPassword('');
      setConfirmPassword('');
      toast({
        type: 'success',
        title: 'Password Changed',
        description: 'Your security credentials have been updated.'
      });
    } catch (err: any) {
      toast({
        type: 'error',
        title: 'Update Failed',
        description: err.message
      });
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div>
        <h1 className="text-2xl font-bold text-white mb-1">Account Settings</h1>
        <p className="text-[var(--color-text-secondary)] text-sm">Manage your profile information and security credentials.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Profile Settings */}
        <div className="space-y-6">
          <div className="flex items-center gap-2 text-white/50 mb-2">
            <User className="w-4 h-4" />
            <h2 className="text-lg font-bold text-white">Profile Information</h2>
          </div>
          
          <Card className="p-8 border-white/5 bg-white/[0.02]">
            <form onSubmit={handleUpdateProfile} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="fullname">Full Name</Label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                  <Input 
                    id="fullname"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="pl-10"
                    placeholder="Enter your full name"
                  />
                </div>
              </div>

              <div className="space-y-2 opacity-50">
                <Label>Email Address (read-only)</Label>
                <div className="relative">
                  <ShieldCheck className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                  <Input 
                    value={currentUser?.email || ''}
                    disabled
                    className="pl-10 bg-white/[0.01]"
                  />
                </div>
                <p className="text-[10px] text-[var(--color-text-dim)]">To change your email, please contact support.</p>
              </div>

              <Button type="submit" className="w-full" disabled={isUpdatingProfile}>
                {isUpdatingProfile ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                Update Profile
              </Button>
            </form>
          </Card>

          {/* School Affiliation */}
          <div className="pt-4">
            <div className="flex items-center gap-2 text-white/50 mb-4">
              <School className="w-4 h-4" />
              <h2 className="text-lg font-bold text-white">School Affiliation</h2>
            </div>
            <Card className="p-8 border-white/5 bg-white/[0.02] space-y-6">
              <div className="space-y-2">
                <Label>Current Institution</Label>
                <div className="relative">
                  <School className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                  <Input 
                    value={currentUser?.schoolName || 'Not Affiliated'}
                    disabled
                    className="pl-10 bg-white/[0.01]"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>School Enrollment Code (UID)</Label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Zap className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                    <Input 
                      value={currentUser?.schoolId || 'N/A'}
                      disabled
                      className="pl-10 font-mono text-xs bg-white/[0.01]"
                    />
                  </div>
                  <Button 
                    variant="secondary" 
                    className="px-3"
                    onClick={() => {
                      if (currentUser?.schoolId) {
                        navigator.clipboard.writeText(currentUser.schoolId);
                        toast({ type: 'success', title: 'Code Copied' });
                      }
                    }}
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
                <p className="text-[10px] text-[var(--color-text-dim)]">Share this code with students so they can join your school library.</p>
              </div>
            </Card>
          </div>
        </div>

        {/* Security Settings */}
        <div className="space-y-6">
          <div className="flex items-center gap-2 text-white/50 mb-2">
            <Lock className="w-4 h-4" />
            <h2 className="text-lg font-bold text-white">Security & Privacy</h2>
          </div>

          <Card className="p-8 border-white/5 bg-white/[0.02]">
            <form onSubmit={handleUpdatePassword} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="new-password">New Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                  <Input 
                    id="new-password"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="pl-10"
                    placeholder="Min. 6 characters"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirm-password">Confirm Password</Label>
                <div className="relative">
                  <ShieldCheck className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                  <Input 
                    id="confirm-password"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="pl-10"
                    placeholder="Repeat new password"
                  />
                </div>
              </div>

              <div className="p-4 rounded-xl bg-amber-500/5 border border-amber-500/10 flex gap-3">
                <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <p className="text-[10px] text-amber-200/60 leading-relaxed">
                  Changing your password will update your login credentials for all linked devices.
                </p>
              </div>

              <Button type="submit" variant="secondary" className="w-full" disabled={isUpdatingPassword}>
                {isUpdatingPassword ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <ShieldCheck className="w-4 h-4 mr-2" />}
                Change Password
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}
