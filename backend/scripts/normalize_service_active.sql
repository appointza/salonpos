-- Canonicalize service.active for public booking filters.
UPDATE services SET active = 'Yes'
WHERE trim(lower(coalesce(active, ''))) IN ('', 'yes', 'active');

UPDATE services SET active = 'No'
WHERE trim(lower(coalesce(active, ''))) IN ('no', 'inactive');