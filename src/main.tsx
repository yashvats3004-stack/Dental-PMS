import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {PWAUpdateBanner} from './components/PWAUpdateBanner.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <>
    <App />
    <PWAUpdateBanner />
  </>
);
