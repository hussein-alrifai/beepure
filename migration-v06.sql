begin;
create table public.bp_expenses (
 id uuid primary key default gen_random_uuid(),
 expense_date date not null,
 category text not null check(category in ('production','packaging','delivery','marketing','equipment','other')),
 amount_cents integer not null check(amount_cents between 1 and 100000000),
 description text not null check(length(trim(description)) between 1 and 300),
 created_at timestamptz not null default now()
);
alter table public.bp_expenses enable row level security;
revoke all on public.bp_expenses from anon,authenticated;
grant select,insert,update,delete on public.bp_expenses to authenticated;
create policy bp_expenses_staff on public.bp_expenses for all to authenticated using(public.bp_is_admin()) with check(public.bp_is_admin());
create function public.bp_finance_report(p_from date,p_to date) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare report jsonb;
begin
 if not public.bp_is_admin() then raise exception 'Staff only'; end if;
 if p_from is null or p_to is null or p_from>p_to or p_to-p_from>366 then raise exception 'Invalid reporting period (maximum 367 days)'; end if;
 with orders as (
 select * from public.bp_orders where (created_at at time zone 'Asia/Beirut')::date between p_from and p_to
 ), completed as (select * from orders where status='test_completed'),
 sales as (select i->>'id' as product_id, sum((i->>'qty')::bigint) units, sum((i->>'qty')::bigint*(i->>'unit_cents')::bigint) gross_cents from completed cross join lateral jsonb_array_elements(items) i group by 1),
 expenses as (select category,sum(amount_cents) amount_cents from public.bp_expenses where expense_date between p_from and p_to group by category)
 select jsonb_build_object('orders',(select count(*) from orders),'completed',(select count(*) from completed),'cancelled',(select count(*) from orders where status='test_cancelled'),'completed_total_cents',(select coalesce(sum(total_cents),0) from completed),'discount_cents',(select coalesce(sum(discount_cents),0) from completed),'delivery_cents',(select coalesce(sum(delivery_cents),0) from completed),'expense_cents',(select coalesce(sum(amount_cents),0) from expenses),'products',coalesce((select jsonb_agg(to_jsonb(s) order by units desc,product_id) from sales s),'[]'::jsonb),'expense_categories',coalesce((select jsonb_agg(to_jsonb(e) order by category) from expenses e),'[]'::jsonb)) into report;
 return report;
end $$;
revoke all on function public.bp_finance_report(date,date) from public;
grant execute on function public.bp_finance_report(date,date) to authenticated;
commit;
