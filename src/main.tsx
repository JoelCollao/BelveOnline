import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './styles/tokens.css';
import './styles/keyframes.css';
import './styles/base.css';
import App from './App';
import { bootstrap } from './app/bootstrap';
import { StoreProvider } from './adapters/react/StoreProvider';

/* await bootstrap() antes de montar: sin estado de carga ni CLS (SDD §4.6) */
const { store, catalog, registerOrder } = await bootstrap();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider store={store} catalog={catalog} registerOrder={registerOrder}>
      <BrowserRouter><App /></BrowserRouter>
    </StoreProvider>
  </StrictMode>,
);
