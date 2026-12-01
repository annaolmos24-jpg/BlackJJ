// Web Worker adapter (ADR 0006): maps SimRequest/SimResponse to runSimulation.
/// <reference lib="webworker" />
import { runSimulation } from './runner';
import type { SimRequest, SimResponse } from './types';

const ctx = self as unknown as DedicatedWorkerGlobalScope;
const cancelled = new Set<number>();

const post = (msg: SimResponse) => ctx.postMessage(msg);

ctx.onmessage = (ev: MessageEvent<SimRequest>) => {
  const msg = ev.data;
  if (msg.type === 'cancel') {
    cancelled.add(msg.runId);
    return;
  }
  if (msg.type === 'start') {
    const { runId, config } = msg;
    runSimulation(config, {
      onProgress: (progress) => post({ type: 'progress', runId, progress }),
      shouldCancel: () => cancelled.has(runId),
    }).then(
      (result) => post({ type: 'done', runId, result }),
      (err: unknown) => post({ type: 'error', runId, message: err instanceof Error ? err.message : String(err) }),
    ).finally(() => cancelled.delete(runId));
  }
};
