-- Rendre price nullable dans fare_packages
-- Les "points d'intérêt" sont créés sans prix (price = NULL).
-- Les prix réels sont définis par zone dans la page "Zones tarifaires",
-- qui crée des lignes fare_packages distinctes avec zone_id + prix > 0.
ALTER TABLE fare_packages DROP CONSTRAINT IF EXISTS fare_packages_price_check;
ALTER TABLE fare_packages ALTER COLUMN price DROP NOT NULL;
