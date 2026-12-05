/** The jobs the app sends to the solver worker: the generator's own (`generator/jobs.ts`) and the theory examples. */
import { runJob, type Job } from '../generator';
import { examplesFor, type TheoryExample } from './theory/examples';

export interface ExampleJob {
  readonly kind: 'examples';
  readonly species: 1 | 2 | 3 | 4 | 5;
  readonly voices: 2 | 3 | 4;
}
export type WorkerJob = Job | ExampleJob;

export interface WorkerRequest {
  readonly id: number;
  readonly job: WorkerJob;
}
export type WorkerReply = { readonly id: number; readonly result: unknown } | { readonly id: number; readonly error: string };

export type ExamplesResult = TheoryExample[];

/** Does a job, here and now (in the worker, or on the page when there is no worker). */
export function doJob(job: WorkerJob): unknown {
  return job.kind === 'examples' ? examplesFor(job.species, job.voices) : runJob(job);
}
