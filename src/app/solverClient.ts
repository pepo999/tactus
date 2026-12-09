/**
 * Runs the slow searches (`generator/jobs.ts`, and the theory examples) in a Web Worker, so the page can show a loader and
 * stay responsive. Quick jobs, and any job when the browser has no workers, run on the page. `cancelJobs` stops whatever is
 * running (the worker is ended, and a new one starts at the next job): used when the user leaves the screen.
 */
import { isQuick, type Job, type JobResults } from '../generator';
import { doJob, type CanonExampleJob, type ExampleJob, type ExamplesResult, type WorkerJob, type WorkerReply } from './solverJobs';

export type ResultOfJob<J extends WorkerJob> = J extends ExampleJob | CanonExampleJob ? ExamplesResult : J extends Job ? JobResults[J['kind']] : never;

export class CancelledError extends Error {
  constructor() {
    super('The job was cancelled');
  }
}

interface Pending {
  readonly resolve: (value: unknown) => void;
  readonly reject: (reason: unknown) => void;
}

let worker: Worker | undefined;
let nextId = 1;
const pending = new Map<number, Pending>();

function ensureWorker(): Worker {
  if (worker) return worker;
  const created = new Worker(new URL('./solverWorker.ts', import.meta.url), { type: 'module' });
  created.addEventListener('message', ({ data }: MessageEvent<WorkerReply>) => {
    const waiting = pending.get(data.id);
    if (!waiting) return;
    pending.delete(data.id);
    if ('error' in data) waiting.reject(new Error(data.error));
    else waiting.resolve(data.result);
  });
  created.addEventListener('error', (event) => {
    // the worker could not start or crashed: fail what is waiting, and start over at the next job
    for (const waiting of pending.values()) waiting.reject(new Error(event.message || 'The worker failed'));
    pending.clear();
    created.terminate();
    if (worker === created) worker = undefined;
  });
  worker = created;
  return created;
}

export function runInWorker<J extends WorkerJob>(job: J): Promise<ResultOfJob<J>> {
  const quick = job.kind !== 'examples' && job.kind !== 'canonExamples' && isQuick(job);
  if (quick || typeof Worker === 'undefined') {
    try {
      return Promise.resolve(doJob(job) as ResultOfJob<J>);
    } catch (error) {
      return Promise.reject(error);
    }
  }
  return new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve: resolve as (value: unknown) => void, reject });
    ensureWorker().postMessage({ id, job });
  });
}

/** Ends the running search (if any); what was waiting for it fails with `CancelledError`. */
export function cancelJobs(): void {
  worker?.terminate();
  worker = undefined;
  for (const waiting of pending.values()) waiting.reject(new CancelledError());
  pending.clear();
}
