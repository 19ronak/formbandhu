import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import TestPortalApp from './TestPortalApp';

createRoot(document.getElementById('test-portal-root')!).render(
  <StrictMode>
    <TestPortalApp />
  </StrictMode>,
);
