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
    (8, 'olive oil', 884.0, 0.0, 0.0, 100.0, 0.0, NULL);

