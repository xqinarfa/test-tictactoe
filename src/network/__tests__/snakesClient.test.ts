import { describe, expect, it } from 'vitest';
import { normalizeRoom } from '../snakesClient';

describe('Snakes room data', () => {
  it('drops unknown cards and events while preserving valid cards', () => {
    const room = normalizeRoom('TEST', JSON.parse(`{
      "players": { "A": { "cards": [
        { "id": "unknown" }, { "id": "constructor" },
        { "id": "snake_shield", "used": true }
      ] } },
      "lastCardEvent": { "eventId": 1, "actorId": "A", "cardId": "unknown" }
    }`));
    expect(room.players[0].cards).toEqual([{ id: 'snake_shield', used: true }]);
    expect(room.lastCardEvent).toBeNull();
  });

  it.each([[0, 1], [1, 1], [2.5, 1], [42, 42], [100, 100], [150, 1]])(
    'normalizes position %i to square %i',
    (position, expected) => {
      const room = normalizeRoom('TEST', { players: { A: { position } } });
      expect(room.players[0].position).toBe(expected);
      expect(room.rankings[0].position).toBe(expected);
    },
  );
});
