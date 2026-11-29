-- A BIN velocity challenge is a request for step-up. It is satisfied when the shopper
-- approves with a NoosID passkey, or pays with a card that this customer already paid
-- with successfully from this same device (recorded at session creation, point in time).
ALTER TABLE tx_sessions ADD COLUMN returning_card BOOLEAN NOT NULL DEFAULT FALSE;
