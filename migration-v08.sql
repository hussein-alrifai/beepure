begin;
-- Keep the sandbox checkout restricted to explicitly authorised staff.
-- No live payment or order creation is introduced by this migration.
revoke execute on function public.bp_test_order_v5(text,text,text,jsonb,text,text) from public, anon, authenticated;
create function public.bp_staff_test_order(p_customer text,p_phone text,p_address text,p_items jsonb,p_region text,p_code text) returns uuid
language plpgsql security definer set search_path='' as $$
begin
 if not public.bp_is_admin() then raise exception 'Checkout unavailable: staff testing only'; end if;
 return public.bp_test_order_v5(p_customer,p_phone,p_address,p_items,p_region,p_code);
end $$;
revoke all on function public.bp_staff_test_order(text,text,text,jsonb,text,text) from public,anon,authenticated;
grant execute on function public.bp_staff_test_order(text,text,text,jsonb,text,text) to authenticated;
commit;
