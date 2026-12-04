\set ON_ERROR_STOP on
-- Contract end fixtures for the chip „Welche Verträge laufen in den nächsten 2 Monaten aus?“ (bpp-agent D-1144), demo DB only.
-- Usage (lib.sh): pgw -1 -v db=$DEMO_DB -f contract-end-seed.sql, after dashboard-seed.sql (customer Maria Huber of Makler A).
-- Two contracts of Maria Huber, ends relative to today in Vienna: POL-EVEND-IN-1 ends in 20 days (inside), POL-EVEND-OUT-1 in 100 days.
-- Idempotent upsert by fixed id, so a rerun moves the ends to the new today.
select set_config('eval.db', :'db', false) as eval_db \gset
do $$ begin if current_database() <> current_setting('eval.db') or current_database() not like 'bpp_agent_demo\_%' or current_database() = 'bpp_agent_demo_train' then raise exception 'refused: %', current_database(); end if; end $$;
insert into contracts (id, contract_product_type, brokernet_product_type, brokernet_product_name, product_name, polizze_number, contract_status,
                       contract_bearbeitungs_status, customer_id, contract_begin_at, contract_end_at, created_by_name, created_by_type, created_at, is_soft_deleted)
select v.id::uuid, 'haftpflichtversicherung'::contract_product_type, 'gewerbliche_versicherungsprodukte'::brokernet_product_type,
       'gewerbliche_haftpflichtversicherung'::brokernet_product_name, 'Eval Vertragsende', v.pol, 'aktiv'::contract_status,
       'aktion_erforderlich'::contract_bearbeitungs_status, 'db5d0000-0000-4000-8000-000000004001',
       ((now() at time zone 'Europe/Vienna')::date - 300)::timestamp at time zone 'UTC',
       ((now() at time zone 'Europe/Vienna')::date + v.days)::timestamp at time zone 'UTC',
       'Contract End Eval Seed', 'system', now(), false
from (values ('db5d0000-0000-4000-8000-00000000e001', 'POL-EVEND-IN-1', 20), ('db5d0000-0000-4000-8000-00000000e002', 'POL-EVEND-OUT-1', 100)) v(id, pol, days)
on conflict (id) do update set contract_end_at = excluded.contract_end_at, contract_begin_at = excluded.contract_begin_at,
  customer_id = excluded.customer_id, contract_status = excluded.contract_status, is_soft_deleted = false, deleted_at = null;
