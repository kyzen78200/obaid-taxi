-- Autoriser price = 0 dans fare_packages
-- Les "points d'intérêt" sont créés sans prix (price = 0 comme placeholder).
-- Les prix réels sont définis par zone dans la page "Zones tarifaires",
-- qui crée des lignes fare_packages distinctes avec zone_id + prix.
ALTER TABLE fare_packages DROP CONSTRAINT IF EXISTS fare_packages_price_check;
ALTER TABLE fare_packages ADD CONSTRAINT fare_packages_price_check CHECK (price >= 0);
