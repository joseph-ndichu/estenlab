// Pages Functions middleware: pass every request to the Worker handler in
// worker/src/index.ts. The admin API and page are part of the Worker now
// (worker/src/admin/), so this file only forwards.
import worker from "../worker/src/index";

type WorkerEnvironment = Parameters<NonNullable<typeof worker.fetch>>[1];

export async function onRequest(context: { request: Request; env: WorkerEnvironment }): Promise<Response> {
  return worker.fetch!(context.request, context.env);
}
