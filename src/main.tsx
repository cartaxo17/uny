import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { UnyProvider } from './context/UnyContext';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <UnyProvider>
      <App />
    </UnyProvider>
  </StrictMode>
);
