import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './styles/tokens.css';
import './styles/keyframes.css';
import './styles/base.css';
import App from './App';
import { bootstrap } from './app/bootstrap';
import { StoreProvider } from './adapters/react/StoreProvider';

const root = createRoot(document.getElementById('root')!);
if (/^\/admin\/?$/.test(location.pathname)) {
  /* el panel va aparte: ni carga el estado de la tienda ni pesa en ella */
  const [{ AdminPage }, { httpAdmin }] = await Promise.all([import('./components/Admin/AdminPage'), import('./adapters/admin/httpAdmin')]);
  root.render(<StrictMode><AdminPage api={httpAdmin} /></StrictMode>);
} else if (/^\/privacidad\/?$/.test(location.pathname)) {
  const { PrivacyPage } = await import('./components/Privacy/PrivacyPage');
  root.render(<StrictMode><PrivacyPage /></StrictMode>);
} else {
  /* await bootstrap() antes de montar: sin estado de carga ni CLS (SDD §4.6) */
  const { store, catalog, registerOrder } = await bootstrap();
  root.render(
    <StrictMode>
      <StoreProvider store={store} catalog={catalog} registerOrder={registerOrder}>
        <BrowserRouter><App /></BrowserRouter>
      </StoreProvider>
    </StrictMode>,
  );
}
