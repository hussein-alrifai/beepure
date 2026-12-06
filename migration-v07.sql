begin;
create table public.bp_profiles(user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade, display_name text not null check(length(trim(display_name)) between 1 and 80), newsletter boolean not null default false);
create table public.bp_reviews(id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, product_id text not null references public.bp_products(id), rating integer not null check(rating between 1 and 5), body text not null check(length(trim(body)) between 1 and 1000), created_at timestamptz not null default now(), approved boolean not null default false, unique(user_id,product_id));
create table public.bp_enquiries(id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, subject text not null check(length(trim(subject)) between 1 and 120), body text not null check(length(trim(body)) between 1 and 2000), created_at timestamptz not null default now(), resolved boolean not null default false);
alter table public.bp_profiles enable row level security;
alter table public.bp_reviews enable row level security;
alter table public.bp_enquiries enable row level security;
revoke all on public.bp_profiles,public.bp_reviews,public.bp_enquiries from public,anon,authenticated;
grant select,insert,update(user_id,display_name,newsletter) on public.bp_profiles to authenticated;
create policy bp_profiles_own on public.bp_profiles for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
grant select on public.bp_reviews to authenticated;
grant insert(product_id,rating,body),update(approved) on public.bp_reviews to authenticated;
create policy bp_reviews_read on public.bp_reviews for select to authenticated using(user_id=auth.uid() or public.bp_is_admin());
create policy bp_reviews_submit on public.bp_reviews for insert to authenticated with check(user_id=auth.uid() and not approved and exists(select 1 from public.bp_products p where p.id=product_id and p.active));
create policy bp_reviews_moderate on public.bp_reviews for update to authenticated using(public.bp_is_admin()) with check(public.bp_is_admin());
-- Public review projection intentionally excludes account IDs and email addresses.
create function public.bp_public_reviews(p_product text) returns table(rating integer,body text,created_at timestamptz) language sql stable security definer set search_path='' as $$ select r.rating,r.body,r.created_at from public.bp_reviews r join public.bp_products p on p.id=r.product_id where r.approved and p.active and r.product_id=p_product order by r.created_at desc limit 100 $$;
revoke all on function public.bp_public_reviews(text) from public;
grant execute on function public.bp_public_reviews(text) to anon,authenticated;
grant select,insert(subject,body),update(resolved) on public.bp_enquiries to authenticated;
create policy bp_enquiries_read on public.bp_enquiries for select to authenticated using(user_id=auth.uid() or public.bp_is_admin());
create policy bp_enquiries_insert on public.bp_enquiries for insert to authenticated with check(user_id=auth.uid() and not resolved);
create policy bp_enquiries_resolve on public.bp_enquiries for update to authenticated using(public.bp_is_admin()) with check(public.bp_is_admin());
-- Staff-only access to opted-in addresses. No automatic mail is sent.
create function public.bp_newsletter_subscribers() returns table(email text) language plpgsql stable security definer set search_path='' as $$ begin if not public.bp_is_admin() then raise exception 'Staff only'; end if; return query select u.email::text from auth.users u join public.bp_profiles p on p.user_id=u.id where p.newsletter and u.email_confirmed_at is not null and u.email is not null; end $$;
revoke all on function public.bp_newsletter_subscribers() from public;
grant execute on function public.bp_newsletter_subscribers() to authenticated;
commit;
