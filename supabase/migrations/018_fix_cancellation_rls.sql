-- Correction de la policy d'annulation client :
-- L'ancienne policy ne couvrait que status='pending', mais l'app autorise
-- aussi l'annulation des courses 'confirmed' (jusqu'à 2h avant le départ).
DROP POLICY IF EXISTS "bookings: annulation par client" ON bookings;

CREATE POLICY "bookings: annulation par client"
  ON bookings FOR UPDATE
  USING (client_id = auth.uid() AND status IN ('pending', 'confirmed'))
  WITH CHECK (status = 'cancelled');
