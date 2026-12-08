// I3 · Concurrencia real entre sesiones de PostgreSQL (Supabase local): dos ejecuciones simultáneas
// de los trabajadores no escalan ni procesan dos veces lo mismo. Usa `psql` (sin dependencias).
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';

const run = promisify(execFile);
const DB = process.env.SUPABASE_DB_URL ?? '';
if (process.env.REQUIRE_BACKEND === '1' && !DB) throw new Error('Falta SUPABASE_DB_URL');

async function psql(...commands: string[]): Promise<string[]> {
  const args = [DB, '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1'];
  for (const c of commands) args.push('-c', c);
  const { stdout } = await run('psql', args);
  return stdout.split('\n').filter((line) => line !== '');
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
// Reloj adelantado 3 h: el cron real (cada 10 s, hora real) no toca esta alerta, que vence en 1-2 h.
const CLOCK = 'set local cora.clock_offset_seconds = 10800';

describe.skipIf(!DB)('I3 · Trabajadores bajo concurrencia', () => {
  const ws = randomUUID();
  const event = randomUUID();
  const [a, b, d] = [randomUUID(), randomUUID(), randomUUID()];
  const [ma, mb, pp, dev] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];

  it('prepara una alerta ficticia confirmada en la base de datos', async () => {
    await psql(`
      insert into auth.users (id, email, aud, role, raw_app_meta_data) values
        ('${a}', 'a-${a}@ejemplo.test', 'authenticated', 'authenticated', '{}'),
        ('${b}', 'b-${b}@ejemplo.test', 'authenticated', 'authenticated', '{}'),
        ('${d}', 'device-${d}@devices.cora.invalid', 'authenticated', 'authenticated', '{"cora_kind":"device"}');
      insert into public.workspaces (id, name) values ('${ws}', 'Familia ficticia concurrencia');
      insert into public.workspace_members (id, workspace_id, user_id, role, display_name) values
        ('${ma}', '${ws}', '${a}', 'admin', 'Familiar A'), ('${mb}', '${ws}', '${b}', 'caregiver', 'Familiar B');
      insert into public.member_permissions (member_id, capability) values ('${ma}', 'receive_sos'), ('${mb}', 'receive_sos');
      insert into public.protected_people (id, workspace_id, display_name) values ('${pp}', '${ws}', 'Persona protegida');
      insert into public.devices (id, workspace_id, protected_person_id, user_id, platform)
        values ('${dev}', '${ws}', '${pp}', '${d}', 'android');
      insert into public.sos_events (id, workspace_id, protected_person_id, device_id, sim_location_code,
        created_at_device, escalation_first_at, escalation_admin_at)
        values ('${event}', '${ws}', '${pp}', '${dev}', 'SIM-01', now(),
                now() + interval '1 hour', now() + interval '2 hours');`);
    const [count] = await psql(
      `select count(*) from public.notification_outbox where sos_event_id = '${event}'`,
    );
    expect(count).toBe('2');
  });

  it('dos ejecuciones simultáneas del escalado: la segunda salta lo bloqueado y nada se duplica', async () => {
    const first = psql(
      'begin',
      CLOCK,
      'select private.process_escalations()',
      'select pg_sleep(3)',
      'commit',
    );
    await sleep(700);
    const startedB = Date.now();
    const [second] = await psql('begin', CLOCK, 'select private.process_escalations()', 'commit');
    const secondMs = Date.now() - startedB;
    const [firstResult] = await first;

    expect(Number(firstResult)).toBeGreaterThanOrEqual(2);
    expect(second).toBe('0');
    expect(secondMs).toBeLessThan(2000); // SKIP LOCKED: no espera a la otra ejecución
    const [updates] = await psql(`
      select string_agg(event_type::text, ',' order by event_type::text) from public.sos_event_updates
      where sos_event_id = '${event}' and event_type::text like 'escalated%'`);
    expect(updates).toBe('escalated_admin,escalated_first');
    const [rows] = await psql(`
      select string_agg(reason::text || ':' || n, ',' order by reason::text) from (
        select reason, count(*) n from public.notification_outbox where sos_event_id = '${event}' group by reason) s`);
    expect(rows).toBe('escalation_admin:1,escalation_first:2,sos_created:2');
  });

  it('dos ejecuciones simultáneas del outbox: cada aviso se procesa una sola vez', async () => {
    const first = psql('begin', 'select private.process_outbox()', 'select pg_sleep(3)', 'commit');
    await sleep(700);
    await psql('select private.process_outbox()');
    await first;
    const [summary] = await psql(`
      select count(*) || '/' || count(*) filter (where o.status = 'processed') || '/' ||
             count(*) filter (where (select count(*) from public.notification_attempts t where t.outbox_id = o.id) = 1)
      from public.notification_outbox o where o.sos_event_id = '${event}'`);
    expect(summary).toBe('5/5/5');
  });
});
