import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { loading } from './loading';
import { loadPlan } from './net/plan';
import { loadTheme } from './net/theme';

const App = lazy(() => { loading.progress(0.1); return loadTheme().then(loadPlan).then(() => import('./App')).catch((e) => { loading.fail(); throw e; }); }), Admin = lazy(() => import('./admin/Admin'));
const admin = /^\/admin\/?$/.test(location.pathname);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense fallback={null}>{admin ? <Admin /> : <App />}</Suspense>
  </StrictMode>,
);
