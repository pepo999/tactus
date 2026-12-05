/**
 * The Web Worker that runs the slow searches (finding a cantus firmus that can be completed, solutions, the examples of the
 * theory) so the page stays alive while they run. The messages are described in `solverJobs.ts`; `solverClient.ts` is the
 * other end.
 */
import { doJob, type WorkerReply, type WorkerRequest } from './solverJobs';

const scope = self as unknown as {
  addEventListener(type: 'message', listener: (event: MessageEvent<WorkerRequest>) => void): void;
  postMessage(message: WorkerReply): void;
};

scope.addEventListener('message', ({ data }) => {
  try {
    scope.postMessage({ id: data.id, result: doJob(data.job) });
  } catch (error) {
    scope.postMessage({ id: data.id, error: error instanceof Error ? error.message : String(error) });
  }
});
