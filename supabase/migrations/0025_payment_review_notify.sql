-- 0025: tell the vendor when Tarkkash verifies or rejects a payment they recorded.
-- Replaces staff_set_payment_status with the same signature and permission check (writing staff only).
create or replace function public.staff_set_payment_status(p_payment uuid, p_status public.payment_status)
returns void language plpgsql security definer set search_path = public as $$
declare pay public.payments; o public.orders;
begin
  if not public.is_staff_writer() then raise exception 'Not authorised' using errcode = '42501'; end if;
  select * into pay from public.payments where id = p_payment for update;
  if not found then raise exception 'Payment not found'; end if;
  if pay.status = p_status then return; end if;
  update public.payments set status = p_status,
         verified_by = case when p_status = 'verified' then auth.uid() else verified_by end,
         updated_at = now()
   where id = p_payment;
  perform public.write_audit('payment.' || p_status, 'payment', p_payment::text,
                             jsonb_build_object('order_id', pay.order_id, 'from', pay.status));
  select * into o from public.orders where id = pay.order_id;
  if p_status in ('verified', 'rejected') then
    perform public.notify('vendor', o.vendor_id, null,
      case when p_status = 'verified' then 'Payment verified: ' || o.ref_code else 'Payment needs another look: ' || o.ref_code end,
      case when p_status = 'verified' then '₹' || pay.amount || ' confirmed by Tarkkash.'
           else 'Tarkkash could not match ₹' || pay.amount || '. Please record it again with the correct reference.' end,
      '/vendor/orders/' || o.id);
  end if;
end $$;
