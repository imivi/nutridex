-- Default seed data for Nutridex SQLite database
-- Re-runnable without duplicate key errors

-- Default test user: admin / password123 (with is_admin = 1)
INSERT OR IGNORE INTO user (id, username, password_hash, is_admin)
VALUES (
    1,
    'admin',
    '$2b$12$HQrLtP679hLDnGB/Np2bLe7KhSPdm5NQnyWGDO0LfV1YkuB7wYZY.',
    1
);

-- Default non-admin test user: user1 / password123 (with is_admin = 0)
INSERT OR IGNORE INTO user (id, username, password_hash, is_admin)
VALUES (
    2,
    'user1',
    '$2b$12$HQrLtP679hLDnGB/Np2bLe7KhSPdm5NQnyWGDO0LfV1YkuB7wYZY.',
    0
);

-- Default non-admin test user: user2 / password123 (with is_admin = 0)
INSERT OR IGNORE INTO user (id, username, password_hash, is_admin)
VALUES (
    3,
    'user2',
    '$2b$12$HQrLtP679hLDnGB/Np2bLe7KhSPdm5NQnyWGDO0LfV1YkuB7wYZY.',
    0
);

-- Common default food reference items (calories, carbs, protein, fats, fiber per 100g)
INSERT OR IGNORE INTO food (id, description, calories_100g, carbs_100g, protein_100g, fats_100g, fiber_100g, user_id)
VALUES
    (1, 'potatoes', 77.0, 17.5, 2.0, 0.1, 2.2, NULL),
    (2, 'pasta', 131.0, 25.0, 5.0, 1.1, 1.8, NULL),
    (3, 'chocolate', 546.0, 60.5, 4.9, 31.0, 7.0, NULL),
    (4, 'banana', 89.0, 22.8, 1.1, 0.3, 2.6, NULL),
    (5, 'chicken breast', 165.0, 0.0, 31.0, 3.6, 0.0, NULL),
    (6, 'white rice', 130.0, 28.2, 2.7, 0.3, 0.4, NULL),
    (7, 'egg', 155.0, 1.1, 13.0, 11.0, 0.0, NULL),
    (8, 'olive oil', 884.0, 0.0, 0.0, 100.0, 0.0, NULL),
    (13, 'cooked potato', 87.0, 20.0, 1.9, 0.1, 1.8, NULL),
    (14, 'potato chips', 536.0, 53.0, 7.0, 34.0, 4.4, NULL),
    (15, 'mashed potatoes', 88.0, 15.0, 1.7, 2.8, 1.3, NULL),
    (16, 'sweet potato', 86.0, 20.1, 1.6, 0.1, 3.0, NULL);

-- Custom foods belonging to user1 (user_id = 2)
INSERT OR IGNORE INTO food (id, description, calories_100g, carbs_100g, protein_100g, fats_100g, fiber_100g, user_id)
VALUES
    (9, 'greek yogurt', 59.0, 3.6, 10.0, 0.4, 0.0, 2),
    (10, 'protein shake', 120.0, 3.0, 24.0, 1.5, 1.0, 2);

-- Custom foods belonging to user2 (user_id = 3)
INSERT OR IGNORE INTO food (id, description, calories_100g, carbs_100g, protein_100g, fats_100g, fiber_100g, user_id)
VALUES
    (11, 'avocado toast', 195.0, 18.0, 4.5, 12.0, 4.0, 3),
    (12, 'peanut butter', 588.0, 20.0, 25.0, 50.0, 6.0, 3);

-- Weight log history for user1 (user_id = 2) across the past 30 days
-- Demonstrates -1kg/week weight loss trend with +/- 1kg daily fluctuations
INSERT OR IGNORE INTO weight (id, day, weight_kg, created_at, user_id)
VALUES
    (1, date('now', '-29 days'), 82.6, date('now', '-29 days') || ' 08:15:00', 2),
    (2, date('now', '-28 days'), 81.9, date('now', '-28 days') || ' 08:15:00', 2),
    (3, date('now', '-27 days'), 81.8, date('now', '-27 days') || ' 08:15:00', 2),
    (4, date('now', '-26 days'), 81.6, date('now', '-26 days') || ' 08:15:00', 2),
    (5, date('now', '-25 days'), 82.0, date('now', '-25 days') || ' 08:15:00', 2),
    (6, date('now', '-24 days'), 82.0, date('now', '-24 days') || ' 08:15:00', 2),
    (7, date('now', '-23 days'), 82.1, date('now', '-23 days') || ' 08:15:00', 2),
    (8, date('now', '-22 days'), 81.3, date('now', '-22 days') || ' 08:15:00', 2),
    (9, date('now', '-21 days'), 81.2, date('now', '-21 days') || ' 08:15:00', 2),
    (10, date('now', '-20 days'), 80.7, date('now', '-20 days') || ' 08:15:00', 2),
    (11, date('now', '-19 days'), 80.6, date('now', '-19 days') || ' 08:15:00', 2),
    (12, date('now', '-18 days'), 80.7, date('now', '-18 days') || ' 08:15:00', 2),
    (13, date('now', '-17 days'), 80.2, date('now', '-17 days') || ' 08:15:00', 2),
    (14, date('now', '-16 days'), 80.1, date('now', '-16 days') || ' 08:15:00', 2),
    (15, date('now', '-15 days'), 80.4, date('now', '-15 days') || ' 08:15:00', 2),
    (16, date('now', '-14 days'), 80.4, date('now', '-14 days') || ' 08:15:00', 2),
    (17, date('now', '-14 days'), 80.8, date('now', '-14 days') || ' 20:30:00', 2),
    (18, date('now', '-13 days'), 79.9, date('now', '-13 days') || ' 08:15:00', 2),
    (19, date('now', '-12 days'), 80.1, date('now', '-12 days') || ' 08:15:00', 2),
    (20, date('now', '-11 days'), 80.2, date('now', '-11 days') || ' 08:15:00', 2),
    (21, date('now', '-10 days'), 79.4, date('now', '-10 days') || ' 08:15:00', 2),
    (22, date('now', '-9 days'), 79.8, date('now', '-9 days') || ' 08:15:00', 2),
    (23, date('now', '-8 days'), 79.8, date('now', '-8 days') || ' 08:15:00', 2),
    (24, date('now', '-7 days'), 79.3, date('now', '-7 days') || ' 08:15:00', 2),
    (25, date('now', '-6 days'), 78.8, date('now', '-6 days') || ' 08:15:00', 2),
    (26, date('now', '-5 days'), 79.4, date('now', '-5 days') || ' 08:15:00', 2),
    (27, date('now', '-4 days'), 78.9, date('now', '-4 days') || ' 08:15:00', 2),
    (28, date('now', '-3 days'), 78.4, date('now', '-3 days') || ' 08:15:00', 2),
    (29, date('now', '-2 days'), 78.1, date('now', '-2 days') || ' 08:15:00', 2),
    (30, date('now', '-1 days'), 78.6, date('now', '-1 days') || ' 08:15:00', 2),
    (31, date('now'), 78.5, date('now') || ' 08:15:00', 2),
    (32, date('now'), 78.9, date('now') || ' 20:30:00', 2);

-- Default daily nutrition targets (calories, protein, carbs, fats, fiber per day)
INSERT OR IGNORE INTO target (id, user_id, calories, protein, carbs, fats, fiber)
VALUES
    (1, 1, 2000.0, 150.0, 200.0, 65.0, 30.0),
    (2, 2, 2100.0, 160.0, 220.0, 65.0, 32.0),
    (3, 3, 1800.0, 130.0, 180.0, 55.0, 25.0);

-- Food diary logs for admin (user_id = 1) and user1 (user_id = 2)
INSERT OR IGNORE INTO logged_foods (id, day, raw_text, created_at, modified_at, user_id)
VALUES
    (1, date('now', '-1 days'), '100g potatoes, 130g pasta, 12g chocolate,
15 rice,
20 grams yogurt', datetime('now', '-1 days'), datetime('now', '-1 days'), 1),
    (2, date('now', '-1 days'), '10g cooked potato, 120 potato chips, 15 chocolate, 35 yogg', datetime('now', '-1 days'), datetime('now', '-1 days'), 2),
    (3, date('now'), '120g beans
15 pumpkin seeds', datetime('now'), datetime('now'), 2);

-- Individual parsed logged food items corresponding to logged_foods
INSERT OR IGNORE INTO logged_food (id, day, food_id, raw_description, grams, user_id)
VALUES
    (1, date('now', '-1 days'), 1, 'potatoes', 100.0, 1),
    (2, date('now', '-1 days'), 2, 'pasta', 130.0, 1),
    (3, date('now', '-1 days'), 3, 'chocolate', 12.0, 1),
    (4, date('now', '-1 days'), 6, 'rice', 15.0, 1),
    (5, date('now', '-1 days'), 14, 'yogurt', 20.0, 1),
    (6, date('now', '-1 days'), 13, 'cooked potato', 10.0, 2),
    (7, date('now', '-1 days'), 14, 'potato chips', 120.0, 2),
    (8, date('now', '-1 days'), 3, 'chocolate', 15.0, 2),
    (9, date('now', '-1 days'), 9, 'yogg', 35.0, 2),
    (10, date('now'), 5, 'beans', 120.0, 2),
    (11, date('now'), 10, 'pumpkin seeds', 15.0, 2);




