import React from 'react';
import { Button, Card } from '../components/ui';
import { User } from '../types';
import { BookOpen } from 'lucide-react';

interface LoginProps {
  onLogin: (user: User) => void;
}

export function Login({ onLogin }: LoginProps) {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-4 font-sans text-slate-900">
      <div className="mb-8 text-center">
        <div className="bg-blue-600 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm">
          <BookOpen className="w-8 h-8 text-white" />
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">AutoExam AI</h1>
        <p className="text-[14px] text-slate-500 mt-2">Generate quizzes automatically</p>
      </div>

      <Card className="w-full max-w-sm p-8 space-y-6 shadow-[0_1px_2px_0_rgba(0,0,0,0.05)] border-slate-200">
        <h2 className="text-[18px] font-semibold text-center text-slate-800">Select Role to Login</h2>
        <div className="space-y-4">
          <Button 
            className="w-full py-4 text-[14px] shadow-sm tracking-wide" 
            onClick={() => onLogin({ id: 'admin1', name: 'Admin User', role: 'admin' })}
          >
            Login as Admin
          </Button>
          <Button 
            variant="secondary" 
            className="w-full py-4 text-[14px]" 
            onClick={() => onLogin({ id: 'user1', name: 'Student One', role: 'user' })}
          >
            Login as Participant
          </Button>
        </div>
      </Card>
      <p className="text-[12px] text-slate-400 mt-8">Note: This is a prototype simulating user auth.</p>
    </div>
  );
}
