import serverless from 'serverless-http';
import { createApiApp } from '../../server/createApiApp.ts';

const app = createApiApp({
  enableCompression: false,
  mountAtRootForServerless: true,
});

export const handler = serverless(app);
