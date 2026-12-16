import { describe, expect, it } from 'vitest';

import { alarmFrom, outboxIdFrom } from './receipt';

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

describe('alerta a pantalla completa', () => {
  const alert = '9c1d2e3f-4a5b-4c6d-8e7f-001122334455';
  it('sale del mensaje de confirmación de un SOS', () => {
    expect(
      alarmFrom({
        data: { cora_receipt: '1', alert_id: alert, title: '🆘 Mamá ha pedido ayuda', body: 'x' },
      }),
    ).toEqual({ alertId: alert, title: '🆘 Mamá ha pedido ayuda', body: 'x', personId: null });
  });
  it('lee dataString y pone textos por defecto', () => {
    const r = alarmFrom({
      data: { dataString: JSON.stringify({ cora_receipt: '1', alert_id: alert }) },
    });
    expect(r?.title).toBe('🆘 SOS en CORA');
  });
  it('lleva el id de la persona para la foto (solo si es un uuid)', () => {
    expect(
      alarmFrom({ data: { cora_receipt: '1', alert_id: alert, person_id: alert } })?.personId,
    ).toBe(alert);
    expect(
      alarmFrom({ data: { cora_receipt: '1', alert_id: alert, person_id: '../x' } })?.personId,
    ).toBeNull();
  });
  it('ignora avisos normales e identificadores raros', () => {
    expect(alarmFrom({ data: { alert_id: alert } })).toBeNull();
    expect(alarmFrom({ data: { cora_receipt: '1', alert_id: 'nope' } })).toBeNull();
    expect(alarmFrom(null)).toBeNull();
  });
});
