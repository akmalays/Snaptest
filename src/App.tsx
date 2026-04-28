/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { useStore } from './hooks/useStore';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';

export default function App() {
  const store = useStore();

  if (!store.currentUser) {
    return <Login onLogin={store.login} />;
  }

  return <Dashboard store={store} />;
}
