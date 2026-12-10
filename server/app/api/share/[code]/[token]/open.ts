// Finds the document of a link without signing in: the shop from the code in the link, then the link inside that
// shop's own transaction (Row-Level Security as everywhere else). Anything wrong is the same "gone" answer.
import { SHOP_CODE } from '@/lib/config';
import { pool, withShop } from '@/lib/db';
import { shopByCode } from '@/lib/public';
import { type Shared, SHARE_CSP, SHARE_TOKEN, gonePage, openShare } from '@/lib/share';

// Never kept by a cache or a search engine, and the link (the token is in it) is not sent on as a referrer.
const HEAD = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow, noarchive', 'referrer-policy': 'no-referrer' };

export const page = (html: string, status = 200) => new Response(html, { status, headers: { ...HEAD, 'content-security-policy': SHARE_CSP } });
export const gone = () => page(gonePage(), 404);

export async function sharedOf(code: string, token: string): Promise<Shared | null> {
  if (!SHOP_CODE.test(code) || !SHARE_TOKEN.test(token)) return null;
  const shop = await shopByCode(pool(), code);
  if (!shop || shop.status !== 'active') return null;
  return withShop(pool(), shop.id, '*', c => openShare(c, token));
}
