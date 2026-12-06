-- BEEPURE V0.8.1: run once after migration-v08.sql. Staff-only sandbox.
begin;
alter table public.bp_variants drop constraint bp_variants_size_check;
alter table public.bp_variants add constraint bp_variants_size_check check (size='1 kg' or (size ~ '^[1-9][0-9]{0,4} g$' and size <> '1000 g'));
alter table public.bp_variants add column custom_extra_cents integer not null default 300 check(custom_extra_cents between 0 and 1000000);
update public.bp_variants set custom_extra_cents=case size when '250 g' then 165 when '1 kg' then 570 else 300 end;
-- Historical stock log entries retain the weight at the time of each movement.
alter table public.bp_stock_log drop constraint bp_stock_log_product_id_size_fkey;
alter table public.bp_stock_log add constraint bp_stock_log_product_id_fkey foreign key(product_id) references public.bp_products(id);
-- Prevent changing a variant used by an outstanding reservation; cancel or complete it first.
create function public.bp_guard_size_change() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.size is distinct from old.size and exists (
  select 1 from public.bp_orders o cross join lateral jsonb_array_elements(o.items) i
  where o.stock_reserved and i->>'id'=old.product_id and i->>'size'=old.size
 ) then raise exception 'This size has an outstanding test order. Complete or cancel it before changing the weight.'; end if;
 return new;
end $$;
revoke all on function public.bp_guard_size_change() from public,anon,authenticated;
create trigger bp_size_change_guard before update of size on public.bp_variants for each row execute function public.bp_guard_size_change();
create function public.bp_initial_custom_extra() returns trigger language plpgsql set search_path='' as $$
begin
 new.custom_extra_cents:=case new.size when '250 g' then 165 when '1 kg' then 570 else 300 end;
 return new;
end $$;
create trigger bp_new_size_extra before insert on public.bp_variants for each row execute function public.bp_initial_custom_extra();
create or replace function public.bp_test_order_v5(p_customer text,p_phone text,p_address text,p_items jsonb,p_region text,p_code text) returns uuid language plpgsql security definer set search_path='' as $$
declare i jsonb; v record; q integer; unit_price integer; total integer:=0; result jsonb:='[]'; oid uuid; custom boolean; nuts jsonb; fee integer; discount integer:=0; promo integer; entered_code text:=upper(trim(coalesce(p_code,'')));
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 select fee_cents into fee from public.bp_delivery where id=p_region and active; if not found then raise exception 'Delivery unavailable'; end if;
 if length(trim(coalesce(p_customer,''))) not between 1 and 120 or length(trim(coalesce(p_phone,''))) not between 5 and 40 or length(trim(coalesce(p_address,''))) not between 1 and 500 then raise exception 'Invalid delivery details'; end if;
 if jsonb_typeof(p_items) is distinct from 'array' then raise exception 'Invalid basket'; end if;
 if jsonb_array_length(p_items) not between 1 and 30 then raise exception 'Invalid basket'; end if;
 for i in select value from jsonb_array_elements(p_items) order by value->>'id',value->>'size' loop
 q:=(i->>'qty')::integer; if q is null or q not between 1 and 20 then raise exception 'Invalid quantity'; end if;
 select p.name_en,p.category,b.price_cents,b.stock,b.custom_extra_cents into v from public.bp_products p join public.bp_variants b on b.product_id=p.id where p.active and p.id=i->>'id' and b.size=i->>'size' for update of b;
 if not found or v.stock<q then raise exception 'Product unavailable'; end if;
 custom:=coalesce((i->>'custom')::boolean,false); unit_price:=v.price_cents; nuts:='[]';
 if custom then
 nuts:=i->'nuts'; if v.category<>'pure' or jsonb_typeof(nuts) is distinct from 'array' then raise exception 'Invalid custom jar'; end if;
 if jsonb_array_length(nuts) not between 1 and 4 or exists(select 1 from jsonb_array_elements(nuts) n where n not in ('0'::jsonb,'1'::jsonb,'2'::jsonb,'3'::jsonb)) then raise exception 'Invalid nuts'; end if;
 unit_price:=unit_price+v.custom_extra_cents;
 end if;
 update public.bp_variants set stock=stock-q where product_id=i->>'id' and size=i->>'size' and stock>=q; if not found then raise exception 'Insufficient stock'; end if;
 total:=total+unit_price*q;
 result:=result||jsonb_build_array(jsonb_build_object('id',i->>'id','name',v.name_en,'size',i->>'size','qty',q,'unit_cents',unit_price,'custom',custom,'nuts',nuts,'message',case when custom then left(coalesce(i->>'message',''),80) else '' end));
 end loop;
 if entered_code<>'' then select percent into promo from public.bp_promos where bp_promos.code=upper(trim(p_code)) and active and (expires_at is null or expires_at>now()); if not found then raise exception 'Invalid or expired discount code'; end if; discount:=floor(total::numeric*promo/100); end if;
 insert into public.bp_orders(customer,phone,address,items,total_cents,customer_id,region_id,delivery_cents,discount_cents,promo_code,stock_reserved) values(trim(p_customer),trim(p_phone),trim(p_address),result,total+fee-discount,auth.uid(),p_region,fee,discount,nullif(entered_code,''),true) returning id into oid; return oid;
end $$;
-- Keep V0.8's restriction on the underlying checkout RPC.
revoke execute on function public.bp_test_order_v5(text,text,text,jsonb,text,text) from public,anon,authenticated;
commit;
