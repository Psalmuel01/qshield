import type {IncomingMessage, ServerResponse} from 'node:http';
import {handleRequest} from './web.ts';

process.env.QSHIELD_WEB_ROOT='dist/apps/web';

export default function vercelHandler(req:IncomingMessage,res:ServerResponse) {
  const url=new URL(req.url??'/','http://localhost');
  const path=url.searchParams.get('__qshield_route');
  if (path?.startsWith('/')) url.pathname=path;
  url.searchParams.delete('__qshield_route');
  return handleRequest(req,res,url);
}
