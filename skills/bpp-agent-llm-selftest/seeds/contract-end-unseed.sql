\set ON_ERROR_STOP on
-- Removes the two contracts of contract-end-seed.sql by id.
select set_config('eval.db', :'db', false) as eval_db \gset
do $$ begin if current_database() <> current_setting('eval.db') or current_database() not like 'bpp_agent_demo\_%' or current_database() = 'bpp_agent_demo_train' then raise exception 'refused: %', current_database(); end if; end $$;
delete from contracts where id in ('db5d0000-0000-4000-8000-00000000e001', 'db5d0000-0000-4000-8000-00000000e002');
