import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Toaster } from './components/ui/Toaster';
import Home from './pages/Home';
import NotFound from './pages/NotFound';

// The admin tool is only used locally, so keep it out of the main bundle.
const AddProject = lazy(() => import('./pages/AddProject'));
// Case studies load on demand, keeping the home page bundle lean.
const CaseStudy = lazy(() => import('./pages/CaseStudy'));
// Khata, the thesis ERP demo: a separate app with its own styles, loaded only when opened.
const ErpApp = lazy(() => import('./erp/ErpApp'));

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/projects/:slug" element={<CaseStudy />} />
          <Route path="/erp/:screen?" element={<ErpApp />} />
          <Route path="/addprojects" element={<AddProject />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      <Toaster />
    </BrowserRouter>
  );
}
