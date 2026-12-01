// Main-thread helper for the Lab (ADR 0006). The only place that constructs a Worker.
import type { SimRequest, SimResponse, SimResult, StartSimulation } from './types';

let nextRunId = 1;

export const startSimulation: StartSimulation = (config, onProgress) => {
  const runId = nextRunId++;
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  let settled = false;

  const result = new Promise<SimResult>((resolve, reject) => {
    const finish = () => { settled = true; worker.terminate(); };
    worker.onmessage = (ev: MessageEvent<SimResponse>) => {
      const msg = ev.data;
      if (msg.runId !== runId) return;
      if (msg.type === 'progress') onProgress(msg.progress);
      else if (msg.type === 'done') { finish(); resolve(msg.result); }
      else if (msg.type === 'error') { finish(); reject(new Error(msg.message)); }
    };
    worker.onerror = (ev: ErrorEvent) => {
      ev.preventDefault();
      finish();
      reject(new Error(ev.message || 'Simulation worker failed'));
    };
    const start: SimRequest = { type: 'start', runId, config };
    worker.postMessage(start);
  });

  return {
    result,
    cancel() {
      if (settled) return;
      const msg: SimRequest = { type: 'cancel', runId };
      worker.postMessage(msg);
    },
  };
};
