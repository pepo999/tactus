/** The jobs the app sends to the solver worker: the generator's own (`generator/jobs.ts`) and the theory examples. */
import { runJob, type Job } from '../generator';
import type { CounterpointStyle } from '../rules';
import { canonExamplesFor, examplesFor, tonalExamplesFor, type TheoryExample } from './theory/examples';

export interface ExampleJob {
  readonly kind: 'examples';
  readonly species: 1 | 2 | 3 | 4 | 5;
  readonly voices: 2 | 3 | 4;
  readonly style?: CounterpointStyle;
}
/** The examples of one family of canons for the theory page (an index in `CANON_FAMILIES`). */
export interface CanonExampleJob {
  readonly kind: 'canonExamples';
  readonly family: number;
}
export type WorkerJob = Job | ExampleJob | CanonExampleJob;

export interface WorkerRequest {
  readonly id: number;
  readonly job: WorkerJob;
}
export type WorkerReply = { readonly id: number; readonly result: unknown } | { readonly id: number; readonly error: string };

export type ExamplesResult = TheoryExample[];

/** Does a job, here and now (in the worker, or on the page when there is no worker). */
export function doJob(job: WorkerJob): unknown {
  if (job.kind === 'canonExamples') return canonExamplesFor(job.family);
  return job.kind === 'examples' ? (job.style === 'tonal' ? tonalExamplesFor(job.species, job.voices) : examplesFor(job.species, job.voices)) : runJob(job);
}
