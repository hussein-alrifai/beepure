begin;
create table public.bp_delivery(id text primary key, name_en text not null, name_ar text not null, fee_cents integer not null check(fee_cents between 0 and 100000), active boolean not null default false);
alter table public.bp_delivery enable row level security;
revoke all on public.bp_delivery from anon,authenticated;
grant select on public.bp_delivery to anon,authenticated;
grant update on public.bp_delivery to authenticated;
create policy bp_delivery_read on public.bp_delivery for select using(active or public.bp_is_admin());
create policy bp_delivery_edit on public.bp_delivery for update to authenticated using(public.bp_is_admin()) with check(public.bp_is_admin());
insert into public.bp_delivery values ('beirut','Beirut','بيروت',300,true),('mount','Mount Lebanon','جبل لبنان',400,true),('north','North Lebanon','شمال لبنان',500,true),('akkar','Akkar','عكار',500,true),('bekaa','Bekaa','البقاع',500,true),('baalbek','Baalbek-Hermel','بعلبك الهرمل',500,true),('south','South Lebanon','جنوب لبنان',500,true),('nabatieh','Nabatieh','النبطية',500,true);
alter table public.bp_orders add column customer_id uuid references auth.users(id) on delete set null, add column region_id text references public.bp_delivery(id), add column delivery_cents integer not null default 0 check(delivery_cents>=0);
create policy bp_customer_orders on public.bp_orders for select to authenticated using(customer_id=auth.uid());
revoke execute on function public.bp_test_order(text,text,text,jsonb) from authenticated;
create function public.bp_test_order_v3(p_customer text,p_phone text,p_address text,p_items jsonb,p_region text) returns uuid language plpgsql security definer set search_path='' as $$
declare i jsonb; v record; q integer; unit_price integer; total integer:=0; result jsonb:='[]'; oid uuid; custom boolean; nuts jsonb; fee integer;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 select fee_cents into fee from public.bp_delivery where id=p_region and active; if not found then raise exception 'Delivery unavailable'; end if;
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
 insert into public.bp_orders(customer,phone,address,items,total_cents,customer_id,region_id,delivery_cents) values(trim(p_customer),trim(p_phone),trim(p_address),result,total+fee,auth.uid(),p_region,fee) returning id into oid; return oid;
end $$;
revoke all on function public.bp_test_order_v3(text,text,text,jsonb,text) from public; grant execute on function public.bp_test_order_v3(text,text,text,jsonb,text) to authenticated;
commit;
