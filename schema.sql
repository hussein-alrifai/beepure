-- Run once in a NEW dedicated BEEPURE Supabase project. Sandbox orders only.
begin;
create table public.bp_admins (user_id uuid primary key references auth.users(id) on delete cascade);
create table public.bp_products (id text primary key check(id in ('oak','wild','orange','comb','propolis','pollen')), name_en text not null, name_ar text not null, category text not null check(category in ('pure','hive')), description_en text not null, description_ar text not null, active boolean not null default true);
create table public.bp_variants (product_id text references public.bp_products(id), size text not null check(size in ('100 g','200 g','250 g','500 g','1 kg')), price_cents integer not null check(price_cents>0 and price_cents<=1000000), stock integer not null default 0 check(stock>=0), primary key(product_id,size));
create table public.bp_orders (id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), customer text not null, phone text not null, address text not null, items jsonb not null, total_cents integer not null, status text not null default 'test_received' check(status in ('test_received','test_preparing','test_completed','test_cancelled')), payment_status text not null default 'not_connected' check(payment_status='not_connected'));
create function public.bp_is_admin() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.bp_admins where user_id=auth.uid()) $$;
revoke all on function public.bp_is_admin() from public; grant execute on function public.bp_is_admin() to anon, authenticated;
alter table public.bp_admins enable row level security; alter table public.bp_products enable row level security; alter table public.bp_variants enable row level security; alter table public.bp_orders enable row level security;
revoke all on public.bp_admins,public.bp_products,public.bp_variants,public.bp_orders from anon,authenticated;
grant select on public.bp_products,public.bp_variants to anon,authenticated;
grant update on public.bp_products,public.bp_variants to authenticated;
grant select on public.bp_orders to authenticated; grant update(status) on public.bp_orders to authenticated;
create policy bp_products_read on public.bp_products for select using(active or public.bp_is_admin());
create policy bp_variants_read on public.bp_variants for select using(exists(select 1 from public.bp_products p where p.id=product_id and p.active) or public.bp_is_admin());
create policy bp_products_edit on public.bp_products for update to authenticated using(public.bp_is_admin()) with check(public.bp_is_admin());
create policy bp_variants_edit on public.bp_variants for update to authenticated using(public.bp_is_admin()) with check(public.bp_is_admin());
create policy bp_orders_read on public.bp_orders for select to authenticated using(public.bp_is_admin());
create policy bp_orders_edit on public.bp_orders for update to authenticated using(public.bp_is_admin()) with check(public.bp_is_admin());
-- Test checkout: server derives price; no payment, stock reservation or fulfilment.
create function public.bp_test_order(p_customer text,p_phone text,p_address text,p_items jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare i jsonb; v record; q integer; unit_price integer; total integer:=0; result jsonb:='[]'; oid uuid; custom boolean; nuts jsonb;
begin
 if length(trim(coalesce(p_customer,''))) not between 1 and 120 or length(trim(coalesce(p_phone,''))) not between 5 and 40 or length(trim(coalesce(p_address,''))) not between 1 and 500 then raise exception 'Invalid delivery details'; end if;
 if jsonb_typeof(p_items) is distinct from 'array' then raise exception 'Invalid basket'; end if;
 if jsonb_array_length(p_items) not between 1 and 30 then raise exception 'Invalid basket'; end if;
 for i in select value from jsonb_array_elements(p_items) loop
 q:=(i->>'qty')::integer; if q is null or q not between 1 and 20 then raise exception 'Invalid quantity'; end if;
 select p.name_en,p.category,b.price_cents,b.stock into v from public.bp_products p join public.bp_variants b on b.product_id=p.id where p.active and p.id=i->>'id' and b.size=i->>'size';
 if not found or v.stock<q then raise exception 'Product unavailable'; end if;
 custom:=coalesce((i->>'custom')::boolean,false); unit_price:=v.price_cents; nuts:='[]';
 if custom then
 nuts:=i->'nuts'; if v.category<>'pure' or jsonb_typeof(nuts) is distinct from 'array' then raise exception 'Invalid custom jar'; end if;
 if jsonb_array_length(nuts) not between 1 and 4 or exists(select 1 from jsonb_array_elements(nuts) n where n not in ('0'::jsonb,'1'::jsonb,'2'::jsonb,'3'::jsonb)) then raise exception 'Invalid nuts'; end if;
 unit_price:=unit_price+case i->>'size' when '250 g' then 165 when '500 g' then 300 when '1 kg' then 570 else 300 end;
 end if;
 total:=total+unit_price*q;
 result:=result||jsonb_build_array(jsonb_build_object('id',i->>'id','name',v.name_en,'size',i->>'size','qty',q,'unit_cents',unit_price,'custom',custom,'nuts',nuts,'message',case when custom then left(coalesce(i->>'message',''),80) else '' end));
 end loop;
 insert into public.bp_orders(customer,phone,address,items,total_cents) values(trim(p_customer),trim(p_phone),trim(p_address),result,total) returning id into oid; return oid;
end $$;
revoke all on function public.bp_test_order(text,text,text,jsonb) from public; grant execute on function public.bp_test_order(text,text,text,jsonb) to authenticated;
commit;
