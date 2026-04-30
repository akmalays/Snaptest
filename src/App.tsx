/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { useStore } from './hooks/useStore';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { ToastProvider } from './hooks/useToast';

export default function App() {
  const store = useStore();

  return (
    <ToastProvider>
      {!store.currentUser ? (
        <Login onLogin={store.login} />
      ) : (
        <Dashboard store={store} />
      )}
    </ToastProvider>
  );
}
