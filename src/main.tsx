import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// The body/face scan feature was removed; clear what it saved in this browser (it can hold a face photo).
try {
  window.localStorage.removeItem('fitmate.bodyScan.v1');
} catch {
  // storage is blocked in this browser: nothing was saved
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
