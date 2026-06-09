-- Backfill empty shared form templates with built-in default fields.
BEGIN;

UPDATE check_in_form_templates
SET daily_fields_json = '[
  {"key":"weightKg","type":"number","label":"Bodyweight (kg)","placeholder":"e.g. 83.4","enabled":true,"order":0},
  {"key":"steps","type":"number","label":"Steps","placeholder":"e.g. 9000","enabled":true,"order":1},
  {"key":"cardioCalories","type":"number","label":"Cardio completed (calories burned)","placeholder":"e.g. 250","enabled":true,"order":2},
  {"key":"trainedToday","type":"toggle","label":"Trained today?","placeholder":"","enabled":true,"order":3},
  {"key":"offplanMeal","type":"text","label":"Offplan meal","placeholder":"e.g. Pizza with friends","enabled":true,"order":4},
  {"key":"dailyEnergy","type":"scale","label":"Daily energy (1-10)","placeholder":"Tap a number below","enabled":true,"order":5},
  {"key":"notes","type":"textarea","label":"Notes","placeholder":"Optional notes for the day","enabled":true,"order":6}
]'::jsonb
WHERE id = 1
  AND (daily_fields_json IS NULL OR jsonb_array_length(daily_fields_json) = 0);

UPDATE check_in_form_templates
SET weekly_fields_json = '[
  {"key":"avgWeight","type":"number","label":"Average weight (kg)","placeholder":"e.g. 82.5","enabled":true,"order":0},
  {"key":"weeklyEnergy","type":"scale","label":"Weekly energy (1–10)","placeholder":"Tap a number below","enabled":true,"order":1},
  {"key":"wins","type":"textarea","label":"Wins this week","placeholder":"What went well?","enabled":true,"order":2},
  {"key":"challenges","type":"textarea","label":"Challenges","placeholder":"What was hard?","enabled":true,"order":3},
  {"key":"waist","type":"number","label":"Measurements — waist (cm)","placeholder":"e.g. 82","enabled":true,"order":4},
  {"key":"photosFront","type":"photos","label":"Progress photo — front","placeholder":"","enabled":true,"order":5},
  {"key":"photosSide","type":"photos","label":"Progress photo — side","placeholder":"","enabled":true,"order":6},
  {"key":"photosBack","type":"photos","label":"Progress photo — back","placeholder":"","enabled":true,"order":7}
]'::jsonb
WHERE id = 1
  AND (weekly_fields_json IS NULL OR jsonb_array_length(weekly_fields_json) = 0);

COMMIT;
