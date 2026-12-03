// src/main.tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/index.css';
import { BootstrapGate } from './app/BootstrapGate';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BootstrapGate />
  </StrictMode>,
);
