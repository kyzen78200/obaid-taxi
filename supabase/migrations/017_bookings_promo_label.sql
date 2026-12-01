-- Stocke l'étiquette de remise appliquée (ex: "Réduction longue distance -20%")
-- NULL si aucune remise sur la course
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS promo_label TEXT;
