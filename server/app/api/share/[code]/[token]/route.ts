// The page a customer opens from the link: the document's name and number, the customer, the shop, and the sheet.
// No script (the whole page is sandboxed), no sign-in.
import { sharePage } from '@/lib/share';
import { gone, page, sharedOf } from './open';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, ctx: { params: Promise<{ code: string; token: string }> }) {
  const { code, token } = await ctx.params;
  const d = await sharedOf(code, token);
  return d ? page(sharePage(d)) : gone();
}
