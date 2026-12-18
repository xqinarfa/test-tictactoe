import type {
  AiDecision,
  AiMoveContext,
  Board,
  EvalResult,
  Player,
  WorkerRequest,
  WorkerResponse,
} from '../types/game';

type WorkerRequestPayload = WorkerRequest extends infer R
  ? R extends WorkerRequest
    ? Omit<R, 'id'>
    : never
  : never;
interface PendingRequest {
  resolve: (value: unknown) => void;
  reject: (reason?: unknown) => void;
}

export class AiWorkerClient {
  private worker: Worker;
  private nextId = 1;
  private pending = new Map<number, PendingRequest>();

  constructor() {
    this.worker = new Worker(new URL('./ai.worker.ts', import.meta.url), {
      type: 'module',
    });

    this.worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const msg = event.data;
      const entry = this.pending.get(msg.id);
      if (!entry) return;
      this.pending.delete(msg.id);

      if (msg.type === 'ERROR') {
        entry.reject(new Error(msg.error));
      } else if (msg.type === 'MOVE_RESULT' || msg.type === 'EVAL_RESULT') {
        entry.resolve(msg.payload);
      } else {
        entry.resolve(undefined);
      }
    };

    this.worker.onerror = (err) => {
      for (const [, entry] of this.pending) {
        entry.reject(err);
      }
      this.pending.clear();
    };
  }

  private send<T>(request: WorkerRequestPayload): Promise<T> {
    const id = this.nextId++;
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, {
        resolve: resolve as (value: unknown) => void,
        reject,
      });
      this.worker.postMessage({ ...request, id } as WorkerRequest);
    });
  }

  computeMove(context: AiMoveContext): Promise<AiDecision> {
    return this.send<AiDecision>({
      type: 'COMPUTE_MOVE',
      payload: context,
    });
  }

  evaluatePosition(board: Board, currentPlayer: Player): Promise<EvalResult> {
    return this.send<EvalResult>({
      type: 'EVALUATE',
      payload: { board, currentPlayer },
    });
  }

  resetTable(): Promise<void> {
    return this.send<void>({ type: 'RESET_TT' });
  }

  terminate(): void {
    this.worker.terminate();
    this.pending.clear();
  }
}
