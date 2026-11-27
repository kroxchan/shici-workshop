import React from 'react';
import { Route, Routes } from 'react-router-dom';

import WorkshopDemo from './pages/WorkshopDemo/WorkshopDemo';
import NotFound from './pages/NotFound/NotFound';

const RoutesComponent = () => {
  return (
    <Routes>
      <Route index element={<WorkshopDemo />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};

export default RoutesComponent;
