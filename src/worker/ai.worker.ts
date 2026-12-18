import { computeAiDecision, computeEvaluation } from '../engine/minimax';
import { TranspositionTable } from '../engine/transposition';
import type { WorkerRequest, WorkerResponse } from '../types/game';

const tt = new TranspositionTable(120_000);

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const req = event.data;

  try {
    switch (req.type) {
      case 'COMPUTE_MOVE': {
        const decision = computeAiDecision(req.payload, tt);
        const res: WorkerResponse = {
          id: req.id,
          type: 'MOVE_RESULT',
          payload: decision,
        };
        self.postMessage(res);
        break;
      }

      case 'EVALUATE': {
        const evalResult = computeEvaluation(
          req.payload.board,
          req.payload.currentPlayer,
          tt,
        );
        const res: WorkerResponse = {
          id: req.id,
          type: 'EVAL_RESULT',
          payload: evalResult,
        };
        self.postMessage(res);
        break;
      }

      case 'RESET_TT': {
        tt.clear();
        const res: WorkerResponse = {
          id: req.id,
          type: 'TT_RESET',
        };
        self.postMessage(res);
        break;
      }
    }
  } catch (err) {
    const res: WorkerResponse = {
      id: req.id,
      type: 'ERROR',
      error: err instanceof Error ? err.message : String(err),
    };
    self.postMessage(res);
  }
};
