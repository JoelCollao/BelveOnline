import { useEffect } from 'react';
import { SvgDefs } from './components/SvgDefs/SvgDefs';
import { Header } from './components/Header/Header';
import { Hero } from './components/Runway/Hero';
import { CatalogSection } from './components/Catalog/CatalogSection';
import { RailSection } from './components/Rail/RailSection';
import { DetailDialog } from './components/Detail/DetailDialog';
import { ReelDialog } from './components/Reel/ReelDialog';
import { FlyingBag } from './components/FlyingBag/FlyingBag';
import { Cursor } from './components/Cursor/Cursor';
import { BagDrawer } from './components/BagDrawer/BagDrawer';
import { Menu } from './components/Menu/Menu';
import { Footer } from './components/Footer/Footer';
import { useDispatch } from './adapters/react/useDispatch';
import { useRouteSync } from './adapters/react/useRouteSync';

export default function App() {
  const dispatch = useDispatch();
  useRouteSync();
  /* la prioridad de Escape vive en el reducer (ui/escape) */
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === 'Escape') dispatch({ type: 'ui/escape' }); };
    addEventListener('keydown', on); return () => removeEventListener('keydown', on);
  }, [dispatch]);
  return (
    <>
      <SvgDefs />
      <Header />
      <main><Hero /><CatalogSection /><RailSection /></main>
      <DetailDialog />
      <ReelDialog />
      <FlyingBag />
      <Cursor />
      <BagDrawer />
      <Menu />
      <Footer />
    </>
  );
}
