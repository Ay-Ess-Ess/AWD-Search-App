/**
 * The website's API: every read and change of data from the browser comes
 * through here. See src/server/rpc for the methods and their checks.
 */
import { handleRpc } from "@/server/rpc/handle";

export async function POST(
  request: Request,
  context: RouteContext<"/api/rpc/[area]/[method]">,
): Promise<Response> {
  const { area, method } = await context.params;
  return handleRpc(request, area, method);
}
