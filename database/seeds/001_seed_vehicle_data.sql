-- Seed Data: Vehicle Makes, Models, and Categories
-- Created: 2024-12-04
-- Description: Seed essential vehicle data for GCC market

BEGIN;

-- Insert common vehicle makes for GCC market
INSERT INTO vehicle_makes (id, name, name_ar, slug, country_code, is_active, sort_order) VALUES
-- Japanese brands (most popular in GCC)
(gen_random_uuid(), 'Toyota', 'تويوتا', 'toyota', 'JP', true, 1),
(gen_random_uuid(), 'Nissan', 'نيسان', 'nissan', 'JP', true, 2),
(gen_random_uuid(), 'Honda', 'هوندا', 'honda', 'JP', true, 3),
(gen_random_uuid(), 'Mitsubishi', 'ميتسوبيشي', 'mitsubishi', 'JP', true, 4),
(gen_random_uuid(), 'Mazda', 'مازدا', 'mazda', 'JP', true, 5),
(gen_random_uuid(), 'Suzuki', 'سوزوكي', 'suzuki', 'JP', true, 6),

-- Korean brands
(gen_random_uuid(), 'Hyundai', 'هيونداي', 'hyundai', 'KR', true, 7),
(gen_random_uuid(), 'Kia', 'كيا', 'kia', 'KR', true, 8),
(gen_random_uuid(), 'Genesis', 'جنيسيس', 'genesis', 'KR', true, 9),

-- German luxury brands
(gen_random_uuid(), 'Mercedes-Benz', 'مرسيدس بنز', 'mercedes-benz', 'DE', true, 10),
(gen_random_uuid(), 'BMW', 'بي ام دبليو', 'bmw', 'DE', true, 11),
(gen_random_uuid(), 'Audi', 'أودي', 'audi', 'DE', true, 12),
(gen_random_uuid(), 'Volkswagen', 'فولكس فاجن', 'volkswagen', 'DE', true, 13),
(gen_random_uuid(), 'Porsche', 'بورش', 'porsche', 'DE', true, 14),

-- American brands
(gen_random_uuid(), 'Ford', 'فورد', 'ford', 'US', true, 15),
(gen_random_uuid(), 'Chevrolet', 'شيفروليه', 'chevrolet', 'US', true, 16),
(gen_random_uuid(), 'GMC', 'جي ام سي', 'gmc', 'US', true, 17),
(gen_random_uuid(), 'Cadillac', 'كاديلاك', 'cadillac', 'US', true, 16),

-- Other popular brands in GCC
(gen_random_uuid(), 'Lexus', 'لكزس', 'lexus', 'JP', true, 17),
(gen_random_uuid(), 'Infiniti', 'انفينيتي', 'infiniti', 'JP', true, 18),
(gen_random_uuid(), 'Land Rover', 'لاند روفر', 'land-rover', 'GB', true, 19),
(gen_random_uuid(), 'Jaguar', 'جاغوار', 'jaguar', 'GB', true, 20),
(gen_random_uuid(), 'Volvo', 'فولفو', 'volvo', 'SE', true, 21);

-- Insert common vehicle models for Toyota (most popular brand in GCC)
INSERT INTO vehicle_models (id, make_id, name, name_ar, slug, vehicle_type, year_start, year_end, is_active, sort_order)
SELECT
    gen_random_uuid(),
    vm.id,
    model_data.name,
    model_data.name_ar,
    model_data.slug,
    model_data.vehicle_type,
    model_data.year_start,
    model_data.year_end,
    true,
    model_data.sort_order
FROM vehicle_makes vm, (VALUES
    ('Camry', 'كامري', 'camry', 'sedan', 2020, NULL, 1),
    ('Corolla', 'كورولا', 'corolla', 'sedan', 2020, NULL, 2),
    ('Land Cruiser', 'لاند كروزر', 'land-cruiser', 'suv', 2020, NULL, 3),
    ('Hilux', 'هايلكس', 'hilux', 'pickup', 2020, NULL, 4),
    ('Prado', 'برادو', 'prado', 'suv', 2020, NULL, 5),
    ('RAV4', 'راف 4', 'rav4', 'suv', 2020, NULL, 6),
    ('Yaris', 'ياريس', 'yaris', 'hatchback', 2020, NULL, 7),
    ('Fortuner', 'فورتنر', 'fortuner', 'suv', 2020, NULL, 8)
) AS model_data(name, name_ar, slug, vehicle_type, year_start, year_end, sort_order)
WHERE vm.slug = 'toyota';

-- Insert common vehicle models for Nissan
INSERT INTO vehicle_models (id, make_id, name, name_ar, slug, vehicle_type, year_start, year_end, is_active, sort_order)
SELECT
    gen_random_uuid(),
    vm.id,
    model_data.name,
    model_data.name_ar,
    model_data.slug,
    model_data.vehicle_type,
    model_data.year_start,
    model_data.year_end,
    true,
    model_data.sort_order
FROM vehicle_makes vm, (VALUES
    ('Patrol', 'باترول', 'patrol', 'suv', 2020, NULL, 1),
    ('Altima', 'التيما', 'altima', 'sedan', 2020, NULL, 2),
    ('Sentra', 'سنترا', 'sentra', 'sedan', 2020, NULL, 3),
    ('X-Trail', 'اكس تريل', 'x-trail', 'suv', 2020, NULL, 4),
    ('Sunny', 'صني', 'sunny', 'sedan', 2020, NULL, 5),
    ('Pathfinder', 'باتفايندر', 'pathfinder', 'suv', 2020, NULL, 6)
) AS model_data(name, name_ar, slug, vehicle_type, year_start, year_end, sort_order)
WHERE vm.slug = 'nissan';

-- Insert parts categories
INSERT INTO parts_categories (id, name, name_ar, slug, description, description_ar, level, path, position, is_active) VALUES
-- Level 1 categories
(gen_random_uuid(), 'Engine', 'المحرك', 'engine', 'Engine components and parts', 'مكونات وقطع غيار المحرك', 1, ARRAY['engine'], 1, true),
(gen_random_uuid(), 'Transmission', 'ناقل الحركة', 'transmission', 'Transmission and drivetrain components', 'مكونات ناقل الحركة ونظام القيادة', 1, ARRAY['transmission'], 2, true),
(gen_random_uuid(), 'Brakes', 'الفرامل', 'brakes', 'Braking system components', 'مكونات نظام الفرامل', 1, ARRAY['brakes'], 3, true),
(gen_random_uuid(), 'Suspension', 'نظام التعليق', 'suspension', 'Suspension and steering components', 'مكونات نظام التعليق والتوجيه', 1, ARRAY['suspension'], 4, true),
(gen_random_uuid(), 'Electrical', 'الكهرباء', 'electrical', 'Electrical and electronic components', 'مكونات كهربائية وإلكترونية', 1, ARRAY['electrical'], 5, true),
(gen_random_uuid(), 'Body', 'الهيكل', 'body', 'Body panels and exterior parts', 'ألواح الهيكل والقطع الخارجية', 1, ARRAY['body'], 6, true),
(gen_random_uuid(), 'Interior', 'التصميم الداخلي', 'interior', 'Interior components and accessories', 'مكونات وملحقات التصميم الداخلي', 1, ARRAY['interior'], 7, true),
(gen_random_uuid(), 'Cooling System', 'نظام التبريد', 'cooling-system', 'Cooling and climate control', 'التبريد والتحكم في المناخ', 1, ARRAY['cooling-system'], 8, true),
(gen_random_uuid(), 'Fuel System', 'نظام الوقود', 'fuel-system', 'Fuel delivery and injection', 'تسليم الوقود والحقن', 1, ARRAY['fuel-system'], 9, true),
(gen_random_uuid(), 'Exhaust', 'العادم', 'exhaust', 'Exhaust system components', 'مكونات نظام العادم', 1, ARRAY['exhaust'], 10, true);

-- Insert Level 2 subcategories for Engine
INSERT INTO parts_categories (id, parent_id, name, name_ar, slug, description, description_ar, level, path, position, is_active)
SELECT
    gen_random_uuid(),
    pc.id,
    subcat.name,
    subcat.name_ar,
    subcat.slug,
    subcat.description,
    subcat.description_ar,
    2,
    ARRAY['engine', subcat.slug],
    subcat.position,
    true
FROM parts_categories pc, (VALUES
    ('Engine Oil', 'زيت المحرك', 'engine-oil', 'Engine oils and lubricants', 'زيوت ومواد تشحيم المحرك', 1),
    ('Oil Filters', 'فلاتر الزيت', 'oil-filters', 'Engine oil filters', 'فلاتر زيت المحرك', 2),
    ('Air Filters', 'فلاتر الهواء', 'air-filters', 'Engine air filters', 'فلاتر هواء المحرك', 3),
    ('Spark Plugs', 'شمعات الإشعال', 'spark-plugs', 'Ignition spark plugs', 'شمعات الإشعال لنظام الاشتعال', 4),
    ('Belts', 'الأحزمة', 'belts', 'Engine belts and timing belts', 'أحزمة المحرك وأحزمة التوقيت', 5),
    ('Water Pumps', 'مضخات المياه', 'water-pumps', 'Engine cooling water pumps', 'مضخات مياه تبريد المحرك', 6),
    ('Gaskets', 'حشوات', 'gaskets', 'Engine gaskets and seals', 'حشوات وأختام المحرك', 7),
    ('Pistons', 'المكابس', 'pistons', 'Engine pistons and rings', 'مكابس وحلقات المحرك', 8)
) AS subcat(name, name_ar, slug, description, description_ar, position)
WHERE pc.slug = 'engine';

COMMIT;