import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// @ts-expect-error CSS side-effect imports are handled by the bundler.
import './index.css';
import App from './App';

const root = document.getElementById('root');
if (!root) throw new Error('Root element was not found.');

createRoot(root).render(<StrictMode><App /></StrictMode>);
