-- Carga de datos: casa "Cadaqués" (anuncio de Airbnb 8410239).
-- Se inserta una sola vez; si ya existe una casa con slug "cadaques" no se toca.
INSERT INTO "House" (
  "id", "name", "slug", "status", "address", "bedrooms", "bathrooms", "maxGuests",
  "description", "areaTips", "icalExportToken", "publicVisible", "notes", "createdAt", "updatedAt"
) VALUES (
  'house_cadaques',
  'Cadaqués',
  'cadaques',
  'EN_ALQUILER',
  'Solanas Resort, Punta Ballena, Maldonado, Uruguay',
  3,
  3,
  8,
  E'Hermosa y moderna casa en Solanas Resort, Punta Ballena. Capacidad para 8 huéspedes, con 3 dormitorios y 3 baños.\n\nDormitorios:\n- Dormitorio 1: 2 camas individuales\n- Dormitorio 2: 1 cama queen\n- Dormitorio 3: 4 camas individuales\n\nComodidades: piscina y jacuzzi privados, wifi, cocina equipada, lavarropas, TV y estacionamiento. Se aceptan mascotas.\n\nIncluye acceso al resort: 5 piscinas, tenis, pádel, gimnasio, sauna y servicio de playa. Las áreas comunes del resort cierran en mayo y junio.',
  E'La playa está a unos 15 minutos a pie.',
  'ical_cadaques_' || md5(random()::text || clock_timestamp()::text),
  true,
  E'Anuncio de Airbnb: https://www.airbnb.com.ar/rooms/8410239\nRating en Airbnb: 4,73 con 116 reseñas (dic 2026).\nPendiente: link iCal de Airbnb.',
  NOW(),
  NOW()
) ON CONFLICT ("slug") DO NOTHING;
