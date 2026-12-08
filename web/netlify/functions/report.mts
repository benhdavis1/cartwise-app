// POST /api/report: prices a phone saw at one store (receipt or shelf), added to the shared list.
import { handleReport } from '../lib/core';
import { blobsKV, serve } from '../lib/serve';

export default (req: Request, context: { ip?: string }) => serve(req, context?.ip, (body, conn) => handleReport(blobsKV(), body, conn));
export const config = { path: '/api/report' };
