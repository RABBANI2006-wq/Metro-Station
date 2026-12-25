import http from './http.js';
import demo from './demo.js';

export default import.meta.env.MODE === 'demo' ? demo : http;
