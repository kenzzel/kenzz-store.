-- KENZZ STORE: pilihan harga/durasi per produk + harga pilihan di keranjang.
-- Jalankan SEKALI di Supabase SQL Editor setelah patch produk mendatang.

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS price_options jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.cart_items
  ADD COLUMN IF NOT EXISTS selected_price bigint,
  ADD COLUMN IF NOT EXISTS selected_option text;

-- Checkout memvalidasi harga pilihan di server agar harga tidak bisa dimanipulasi dari browser.
CREATE OR REPLACE FUNCTION public.create_manual_order(
  p_items jsonb,
  p_delivery_email text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_order_id uuid;
  v_item record;
  v_product public.products%rowtype;
  v_total bigint := 0;
  v_count integer := 0;
  v_option_name text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Silakan login sebelum membuat pesanan';
  END IF;
  IF p_delivery_email IS NULL OR trim(p_delivery_email) = '' OR position('@' IN p_delivery_email) = 0 THEN
    RAISE EXCEPTION 'Email penerima tidak valid';
  END IF;
  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Daftar produk pesanan kosong';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_to_recordset(p_items) AS x(product_id uuid, quantity integer, unit_price bigint, option_name text)
    GROUP BY x.product_id HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Produk yang sama tidak boleh muncul dua kali dalam pesanan';
  END IF;

  FOR v_item IN
    SELECT x.product_id, x.quantity, x.unit_price, x.option_name
    FROM jsonb_to_recordset(p_items) AS x(product_id uuid, quantity integer, unit_price bigint, option_name text)
    ORDER BY x.product_id
  LOOP
    v_count := v_count + 1;
    IF v_item.quantity IS NULL OR v_item.quantity < 1 OR v_item.quantity > 99 THEN
      RAISE EXCEPTION 'Jumlah produk tidak valid';
    END IF;
    SELECT * INTO v_product FROM public.products WHERE id = v_item.product_id FOR UPDATE;
    IF NOT FOUND OR v_product.is_active IS NOT TRUE OR v_product.release_status <> 'released' THEN
      RAISE EXCEPTION 'Produk tidak tersedia lagi';
    END IF;
    IF v_product.stock <> -1 AND v_product.stock < v_item.quantity THEN
      RAISE EXCEPTION 'Stok produk % tidak mencukupi. Sisa stok: %', v_product.name, v_product.stock;
    END IF;
    IF v_item.unit_price IS NULL OR v_item.unit_price < 1 THEN
      RAISE EXCEPTION 'Pilihan harga tidak valid';
    END IF;
    IF jsonb_typeof(v_product.price_options) = 'array' AND jsonb_array_length(v_product.price_options) > 0 THEN
      IF NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements(v_product.price_options) opt
        WHERE (opt->>'price')::bigint = v_item.unit_price
          AND coalesce(opt->>'label','') = coalesce(v_item.option_name,'')
      ) THEN RAISE EXCEPTION 'Pilihan harga produk % sudah berubah. Silakan pilih ulang.', v_product.name; END IF;
    ELSIF v_item.unit_price <> v_product.price THEN
      RAISE EXCEPTION 'Harga produk % tidak valid', v_product.name;
    END IF;
    v_total := v_total + (v_item.unit_price * v_item.quantity);
  END LOOP;

  IF v_count <> jsonb_array_length(p_items) THEN
    RAISE EXCEPTION 'Ada item pesanan yang tidak valid';
  END IF;

  INSERT INTO public.orders(user_id, delivery_email, total_amount, status, payment_method)
  VALUES(v_uid, lower(trim(p_delivery_email)), v_total, 'pending_payment', 'whatsapp_manual')
  RETURNING id INTO v_order_id;

  FOR v_item IN
    SELECT x.product_id, x.quantity, x.unit_price, x.option_name
    FROM jsonb_to_recordset(p_items) AS x(product_id uuid, quantity integer, unit_price bigint, option_name text)
    ORDER BY x.product_id
  LOOP
    SELECT * INTO v_product FROM public.products WHERE id = v_item.product_id;
    v_option_name := coalesce(nullif(trim(v_item.option_name),''),'Pilihan standar');
    INSERT INTO public.order_items(order_id, product_id, product_name, unit_price, quantity)
    VALUES(v_order_id, v_product.id, v_product.name || ' — ' || v_option_name, v_item.unit_price, v_item.quantity);

    IF v_product.stock <> -1 THEN
      UPDATE public.products SET stock = stock - v_item.quantity WHERE id = v_item.product_id;
    END IF;
    DELETE FROM public.cart_items WHERE user_id = v_uid AND product_id = v_item.product_id;
  END LOOP;
  RETURN v_order_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_manual_order(jsonb, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.create_manual_order(jsonb, text) TO authenticated;
