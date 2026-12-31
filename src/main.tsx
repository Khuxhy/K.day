import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { FloatingPet } from './components/FloatingPet';
import './index.css';

const isPetWindow =
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('mode') === 'pet';

createRoot(document.getElementById('root')!).render(
  <StrictMode>{isPetWindow ? <FloatingPet /> : <App />}</StrictMode>,
);
