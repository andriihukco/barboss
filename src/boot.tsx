import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';

const App = lazy(() => import('./App')), Admin = lazy(() => import('./admin/Admin'));
const admin = /^\/admin\/?$/.test(location.pathname);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense fallback={null}>{admin ? <Admin /> : <App />}</Suspense>
  </StrictMode>,
);
