import handler from "vinext/server/fetch-handler";
import { handle, type Config } from "./gateway";
export default {
  fetch(request: Request, env: Config, ctx: ExecutionContext) {
    return handle(request, env, () => handler.fetch(request,env,ctx));
  }
};
