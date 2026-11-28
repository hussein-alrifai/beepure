begin;
-- Sandbox only. Existing orders have no reserved inventory.
alter table public.bp_orders add column stock_reserved boolean not null default false, add column discount_cents integer not null default 0, add column promo_code text;
create table public.bp_promos(code text primary key check(code ~ '^[A-Z0-9_-]{3,30}$'), percent integer not null check(percent between 1 and 90), active boolean not null default false, expires_at timestamptz);
alter table public.bp_promos enable row level security;
revoke all on public.bp_promos from anon,authenticated;
grant select,insert,update on public.bp_promos to authenticated;
create policy bp_promos_staff on public.bp_promos for all to authenticated using(public.bp_is_admin()) with check(public.bp_is_admin());
revoke execute on function public.bp_test_order_v3(text,text,text,jsonb,text) from authenticated;
revoke update(status) on public.bp_orders from authenticated;
create function public.bp_test_order_v5(p_customer text,p_phone text,p_address text,p_items jsonb,p_region text,p_code text) returns uuid language plpgsql security definer set search_path='' as $$
declare i jsonb; v record; q integer; unit_price integer; total integer:=0; result jsonb:='[]'; oid uuid; custom boolean; nuts jsonb; fee integer; discount integer:=0; promo integer; entered_code text:=upper(trim(coalesce(p_code,'')));
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 select fee_cents into fee from public.bp_delivery where id=p_region and active; if not found then raise exception 'Delivery unavailable'; end if;
 if length(trim(coalesce(p_customer,''))) not between 1 and 120 or length(trim(coalesce(p_phone,''))) not between 5 and 40 or length(trim(coalesce(p_address,''))) not between 1 and 500 then raise exception 'Invalid delivery details'; end if;
 if jsonb_typeof(p_items) is distinct from 'array' then raise exception 'Invalid basket'; end if;
 if jsonb_array_length(p_items) not between 1 and 30 then raise exception 'Invalid basket'; end if;
 for i in select value from jsonb_array_elements(p_items) order by value->>'id',value->>'size' loop
 q:=(i->>'qty')::integer; if q is null or q not between 1 and 20 then raise exception 'Invalid quantity'; end if;
 select p.name_en,p.category,b.price_cents,b.stock into v from public.bp_products p join public.bp_variants b on b.product_id=p.id where p.active and p.id=i->>'id' and b.size=i->>'size';
 if not found or v.stock<q then raise exception 'Product unavailable'; end if;
 custom:=coalesce((i->>'custom')::boolean,false); unit_price:=v.price_cents; nuts:='[]';
 if custom then
 nuts:=i->'nuts'; if v.category<>'pure' or jsonb_typeof(nuts) is distinct from 'array' then raise exception 'Invalid custom jar'; end if;
 if jsonb_array_length(nuts) not between 1 and 4 or exists(select 1 from jsonb_array_elements(nuts) n where n not in ('0'::jsonb,'1'::jsonb,'2'::jsonb,'3'::jsonb)) then raise exception 'Invalid nuts'; end if;
 unit_price:=unit_price+case i->>'size' when '250 g' then 165 when '500 g' then 300 when '1 kg' then 570 else 300 end;
 end if;
 update public.bp_variants set stock=stock-q where product_id=i->>'id' and size=i->>'size' and stock>=q; if not found then raise exception 'Insufficient stock'; end if;
 total:=total+unit_price*q;
 result:=result||jsonb_build_array(jsonb_build_object('id',i->>'id','name',v.name_en,'size',i->>'size','qty',q,'unit_cents',unit_price,'custom',custom,'nuts',nuts,'message',case when custom then left(coalesce(i->>'message',''),80) else '' end));
 end loop;
 if entered_code<>'' then select percent into promo from public.bp_promos where bp_promos.code=upper(trim(p_code)) and active and (expires_at is null or expires_at>now()); if not found then raise exception 'Invalid or expired discount code'; end if; discount:=floor(total::numeric*promo/100); end if;
 insert into public.bp_orders(customer,phone,address,items,total_cents,customer_id,region_id,delivery_cents,discount_cents,promo_code,stock_reserved) values(trim(p_customer),trim(p_phone),trim(p_address),result,total+fee-discount,auth.uid(),p_region,fee,discount,nullif(entered_code,''),true) returning id into oid; return oid;
end $$;
revoke all on function public.bp_test_order_v5(text,text,text,jsonb,text,text) from public;
grant execute on function public.bp_test_order_v5(text,text,text,jsonb,text,text) to authenticated;
create function public.bp_set_order_status(p_id uuid,p_status text) returns void language plpgsql security definer set search_path='' as $$
declare o public.bp_orders%rowtype; i jsonb;
begin
 if not public.bp_is_admin() then raise exception 'Staff only'; end if;
 select * into o from public.bp_orders where id=p_id for update;
 if not found then raise exception 'Order not found'; end if;
 if p_status=o.status then return; end if;
 if not ((o.status='test_received' and p_status in ('test_preparing','test_cancelled')) or (o.status='test_preparing' and p_status in ('test_completed','test_cancelled'))) then raise exception 'Invalid status transition'; end if;
 if p_status='test_cancelled' and o.stock_reserved then
 for i in select value from jsonb_array_elements(o.items) order by value->>'id',value->>'size' loop
 update public.bp_variants set stock=stock+(i->>'qty')::integer where product_id=i->>'id' and size=i->>'size';
 if not found then raise exception 'Missing inventory variant'; end if;
 end loop;
 end if;
 update public.bp_orders set status=p_status,stock_reserved=case when p_status in ('test_completed','test_cancelled') then false else stock_reserved end where id=p_id;
end $$;
revoke all on function public.bp_set_order_status(uuid,text) from public;
grant execute on function public.bp_set_order_status(uuid,text) to authenticated;
commit;
