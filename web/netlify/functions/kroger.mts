// POST /api/kroger: today's Kroger prices at one Kroger-family store. The Kroger codes are
// set in Netlify (Site configuration > Environment variables) and never leave the server.
import { handleKroger } from '../lib/core';
import { blobsKV, serve } from '../lib/serve';

declare const Netlify: { env: { get(name: string): string | undefined } };

export default (req: Request, context: { ip?: string }) =>
  serve(req, context?.ip, (body, conn) =>
    handleKroger(blobsKV(), body, { id: Netlify.env.get('KROGER_CLIENT_ID'), secret: Netlify.env.get('KROGER_CLIENT_SECRET') }, conn),
  );
export const config = { path: '/api/kroger' };
