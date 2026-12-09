import { describe, expect, it } from 'vitest';

import { outboxIdFrom } from './receipt';

const id = '3f2b6c1e-9a8d-4e7f-b1c2-0a1b2c3d4e5f';

describe('identificador del aviso push', () => {
  it('lo lee de los datos de FCM', () => {
    expect(outboxIdFrom({ data: { outbox_id: id } })).toBe(id);
  });
  it('lo lee de dataString', () => {
    expect(outboxIdFrom({ data: { dataString: JSON.stringify({ outbox_id: id }) } })).toBe(id);
  });
  it('lo lee de una notificación mostrada', () => {
    expect(
      outboxIdFrom({ notification: { request: { content: { data: { outbox_id: id } } } } }),
    ).toBe(id);
  });
  it('ignora valores que no son UUID', () => {
    expect(outboxIdFrom({ data: { outbox_id: 'x; drop table' } })).toBeNull();
    expect(outboxIdFrom(null)).toBeNull();
  });
});
