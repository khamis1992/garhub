-- Seed Data: Parts Brands
-- Created: 2024-12-04
-- Description: Seed popular parts brands for GCC market

BEGIN;

-- Insert OEM brands
INSERT INTO parts_brands (id, name, name_ar, slug, brand_type, country_origin, quality_rating, gcc_presence, is_active, sort_order) VALUES
-- Japanese OEM brands
(gen_random_uuid(), 'Toyota Genuine Parts', 'قطع غيار تويوتا الأصلية', 'toyota-genuine-parts', 'oem', 'JP', 'oem', true, true, 1),
(gen_random_uuid(), 'Nissan Genuine Parts', 'قطع غيار نيسان الأصلية', 'nissan-genuine-parts', 'oem', 'JP', 'oem', true, true, 2),
(gen_random_uuid(), 'Honda Genuine Parts', 'قطع غيار هوندا الأصلية', 'honda-genuine-parts', 'oem', 'JP', 'oem', true, true, 3),

-- German OEM brands
(gen_random_uuid(), 'Mercedes-Benz Original', 'مرسيدس بنز الأصلي', 'mercedes-benz-original', 'oem', 'DE', 'oem', true, true, 4),
(gen_random_uuid(), 'BMW Original', 'بي أم دبليو الأصلي', 'bmw-original', 'oem', 'DE', 'oem', true, true, 5),
(gen_random_uuid(), 'Volkswagen Original', 'فولكس فاجن الأصلي', 'volkswagen-original', 'oem', 'DE', 'oem', true, true, 6),

-- American OEM brands
(gen_random_uuid(), 'Ford Motorcraft', 'فورد موتوركرافت', 'ford-motorcraft', 'oem', 'US', 'oem', true, true, 7),
(gen_random_uuid(), 'GM Genuine Parts', 'قطع غيار GM الأصلية', 'gm-genuine-parts', 'oem', 'US', 'oem', true, true, 8);

-- Insert premium aftermarket brands
INSERT INTO parts_brands (id, name, name_ar, slug, brand_type, country_origin, quality_rating, gcc_presence, is_active, sort_order) VALUES
-- Japanese aftermarket
(gen_random_uuid(), 'Denso', 'دينسو', 'denso', 'aftermarket', 'JP', 'premium', true, true, 10),
(gen_random_uuid(), 'NGK', 'إن جي كي', 'ngk', 'aftermarket', 'JP', 'premium', true, true, 11),
(gen_random_uuid(), 'Aisin', 'أيسين', 'aisin', 'aftermarket', 'JP', 'premium', true, true, 12),

-- German aftermarket
(gen_random_uuid(), 'Bosch', 'بوش', 'bosch', 'aftermarket', 'DE', 'premium', true, true, 13),
(gen_random_uuid(), 'Bilstein', 'بيلشتاين', 'bilstein', 'aftermarket', 'DE', 'premium', true, true, 14),
(gen_random_uuid(), 'Lemförder', 'ليمفوردر', 'lemforder', 'aftermarket', 'DE', 'premium', true, true, 15),
(gen_random_uuid(), 'Meyle', 'مايل', 'meyle', 'aftermarket', 'DE', 'premium', true, true, 16),

-- American aftermarket
(gen_random_uuid(), 'ACDelco', 'أي سي دلكو', 'acdelco', 'aftermarket', 'US', 'premium', true, true, 17),
(gen_random_uuid(), 'Moog', 'موغ', 'moog', 'aftermarket', 'US', 'premium', true, true, 18),
(gen_random_uuid(), 'Delphi', 'ديلفي', 'delphi', 'aftermarket', 'US', 'premium', true, true, 19),

-- European premium
(gen_random_uuid(), 'Brembo', 'بريمبو', 'brembo', 'aftermarket', 'IT', 'premium', true, true, 20),
(gen_random_uuid(), 'Sachs', 'زاكس', 'sachs', 'aftermarket', 'DE', 'premium', true, true, 21),
(gen_random_uuid(), 'ATE', 'إيه تي إي', 'ate', 'aftermarket', 'DE', 'premium', true, true, 22);

-- Insert standard quality aftermarket brands
INSERT INTO parts_brands (id, name, name_ar, slug, brand_type, country_origin, quality_rating, gcc_presence, is_active, sort_order) VALUES
-- Asian aftermarket
(gen_random_uuid(), 'KYB', 'كي واي بي', 'kyb', 'aftermarket', 'JP', 'standard', true, true, 30),
(gen_random_uuid(), 'Exedy', 'إكزيدي', 'exedy', 'aftermarket', 'JP', 'standard', true, true, 31),
(gen_random_uuid(), 'Mitsubishi Electric', 'ميتسوبيشي إليكتريك', 'mitsubishi-electric', 'aftermarket', 'JP', 'standard', true, true, 32),

-- Value-focused brands
(gen_random_uuid(), 'PartsMaster', 'بارتس ماستر', 'partsmaster', 'aftermarket', 'US', 'economy', true, true, 40),
(gen_random_uuid(), 'Duralast', 'ديرالاست', 'duralast', 'aftermarket', 'US', 'economy', true, true, 41),
(gen_random_uuid(), 'UltraPower', 'ألترا باور', 'ultrapower', 'aftermarket', 'US', 'economy', true, true, 42);

-- Insert performance brands
INSERT INTO parts_brands (id, name, name_ar, slug, brand_type, country_origin, quality_rating, gcc_presence, is_active, sort_order) VALUES
(gen_random_uuid(), 'K&N', 'كي أن أن', 'kn', 'performance', 'US', 'oem_equivalent', true, true, 50),
(gen_random_uuid(), 'HKS', 'إتش كي إس', 'hks', 'performance', 'JP', 'oem_equivalent', true, true, 51),
(gen_random_uuid(), 'Borla', 'بورلا', 'borla', 'performance', 'US', 'oem_equivalent', true, true, 52),
(gen_random_uuid(), 'Eibach', 'ايباتش', 'eibach', 'performance', 'DE', 'oem_equivalent', true, true, 53);

-- Insert GCC-local brands and distributors
INSERT INTO parts_brands (id, name, name_ar, slug, brand_type, country_origin, quality_rating, gcc_presence, is_active, sort_order, metadata) VALUES
(gen_random_uuid(), 'Al-Futtaim Auto Parts', 'قطع غيار الفطيم', 'al-futtaim-auto-parts', 'aftermarket', 'AE', 'standard', true, true, 60, '{"authorized_distributor": ["Toyota", "Lexus"], "established": 1985}'),
(gen_random_uuid(), 'Gargash Enterprises', 'مؤسسات قرقاش', 'gargash-enterprises', 'aftermarket', 'AE', 'standard', true, true, 61, '{"authorized_distributor": ["Mercedes-Benz", "Chrysler"], "established": 1960}'),
(gen_random_uuid(), 'Al Tayer Motors', 'الطاير موتورز', 'al-tayer-motors', 'aftermarket', 'AE', 'standard', true, true, 62, '{"authorized_distributor": ["Ford", "Land Rover", "Jaguar"], "established": 1982}'),
(gen_random_uuid(), 'Arabian Automobiles', 'السيارات العربية', 'arabian-automobiles', 'aftermarket', 'AE', 'standard', true, true, 63, '{"authorized_distributor": ["Nissan", "Infiniti"], "established": 1968}'),
(gen_random_uuid(), 'Juma Al Majid', 'جمعة الماجد', 'juma-al-majid', 'aftermarket', 'AE', 'standard', true, true, 64, '{"authorized_distributor": ["Hyundai", "Mitsubishi"], "established": 1950}');

COMMIT;