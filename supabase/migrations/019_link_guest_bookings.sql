-- Rattache les réservations invité (client_id IS NULL) à un compte client
-- en faisant correspondre guest_phone avec le téléphone du profil,
-- ou guest_email avec l'email auth de l'utilisateur connecté.
--
-- Appelée côté mobile après SIGNED_IN via supabase.rpc('link_guest_bookings').
-- SECURITY DEFINER pour contourner les RLS sur bookings (l'admin écrit pour l'user).

CREATE OR REPLACE FUNCTION public.link_guest_bookings()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id  uuid;
  v_phone    text;
  v_email    text;
  v_count    integer;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Non authentifié';
  END IF;

  -- Récupérer le téléphone depuis profiles
  SELECT phone INTO v_phone
  FROM profiles
  WHERE id = v_user_id;

  -- Récupérer l'email depuis auth.users
  SELECT email INTO v_email
  FROM auth.users
  WHERE id = v_user_id;

  -- Mettre à jour les réservations invité correspondantes
  UPDATE bookings
  SET
    client_id   = v_user_id,
    guest_name  = NULL,
    guest_phone = NULL,
    guest_email = NULL
  WHERE
    client_id IS NULL
    AND (
      (v_phone IS NOT NULL AND guest_phone = v_phone)
      OR
      (v_email IS NOT NULL AND guest_email = v_email)
    );

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- Seuls les utilisateurs authentifiés peuvent appeler cette fonction
REVOKE ALL ON FUNCTION public.link_guest_bookings() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.link_guest_bookings() TO authenticated;
