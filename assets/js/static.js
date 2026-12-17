// Plain pages (privacy, sources, 404): only the shared frame.
import { chrome } from './core.js';

chrome({ title: document.body.dataset.title || 'سبيل - Sabeil' });
