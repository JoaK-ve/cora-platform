-- CORA — DP-06 (aprobada por JoaK el 11/12/2026): permiso de ubicación por familiar.
-- Nuevo permiso en su propia migración: Postgres no deja usar un valor de enum en la misma
-- transacción en la que se añade.
alter type public.member_capability add value if not exists 'view_location';
