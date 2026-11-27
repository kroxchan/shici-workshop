import React from 'react';
import workshopHtml from './workshop.html?raw';

const WorkshopDemo: React.FC = () => (
  <iframe
    title="拾瓷工坊游戏 Demo"
    srcDoc={workshopHtml}
    allow="autoplay; fullscreen"
    style={{
      position: 'fixed',
      inset: 0,
      width: '100%',
      height: '100%',
      border: 0,
      background: '#dddccc',
    }}
  />
);

export default WorkshopDemo;
