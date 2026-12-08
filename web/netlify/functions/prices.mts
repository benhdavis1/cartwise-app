// POST /api/prices: the shared prices at a phone's stores, once enough shoppers agree.
import { handlePrices } from '../lib/core';
import { blobsKV, serve } from '../lib/serve';

export default (req: Request, context: { ip?: string }) => serve(req, context?.ip, (body) => handlePrices(blobsKV(), body));
export const config = { path: '/api/prices' };
