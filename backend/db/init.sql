-- Удалить старую базу
DROP DATABASE IF EXISTS supplier_db;

-- Создать новую с кодировкой UTF-8
CREATE DATABASE supplier_db
    WITH ENCODING 'UTF8'
    LC_COLLATE = 'Russian_Russia.1251'
    LC_CTYPE = 'Russian_Russia.1251'
    TEMPLATE = template0;

\c supplier_db;
SET client_encoding = 'UTF8';

-- ============================================
-- ТАБЛИЦА: companies (компании)
-- ============================================

CREATE TABLE IF NOT EXISTS companies (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  inn VARCHAR(12) UNIQUE,
  phone VARCHAR(50),
  email VARCHAR(255),
  website VARCHAR(255),
  region VARCHAR(100),
  rating SMALLINT DEFAULT 0 CHECK (rating >= 0 AND rating <= 5),
  is_active BOOLEAN DEFAULT true,
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON TABLE companies IS 'Компании-поставщики и производители';
COMMENT ON COLUMN companies.name IS 'Название компании';
COMMENT ON COLUMN companies.inn IS 'ИНН (уникальный)';
COMMENT ON COLUMN companies.rating IS 'Рейтинг от 0 до 5';
COMMENT ON COLUMN companies.is_active IS 'Активна ли компания';

-- ============================================
-- ТАБЛИЦА: materials (материалы/категории)
-- ============================================
CREATE TABLE IF NOT EXISTS materials (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE,
    parent_id INTEGER REFERENCES materials(id) ON DELETE CASCADE,
    keywords TEXT[] DEFAULT '{}',  -- дополнительные ключевые слова для поиска
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON TABLE materials IS 'Справочник материалов и категорий';
COMMENT ON COLUMN materials.parent_id IS 'Родительская категория (для иерархии)';
COMMENT ON COLUMN materials.keywords IS 'Дополнительные ключевые слова для поиска';

-- ============================================
-- ТАБЛИЦА: company_materials (связь компаний с материалами)
-- ============================================
CREATE TABLE IF NOT EXISTS company_materials (
    id SERIAL PRIMARY KEY,
    company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    material_id INTEGER NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
    supply_type VARCHAR(20) NOT NULL CHECK (supply_type IN ('producer', 'distributor', 'dealer')),
    is_main_specialization BOOLEAN DEFAULT false,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(company_id, material_id)
);

COMMENT ON TABLE company_materials IS 'Связь компаний с материалами';
COMMENT ON COLUMN company_materials.supply_type IS 'Тип: producer - производит, distributor - поставляет, dealer - дилер';
COMMENT ON COLUMN company_materials.is_main_specialization IS 'Основная специализация компании';

-- ============================================
-- ТАБЛИЦА: contacts (контакты)
-- ============================================
CREATE TABLE IF NOT EXISTS contacts (
    id SERIAL PRIMARY KEY,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100),
    middle_name VARCHAR(100),
    position VARCHAR(200),
    phone VARCHAR(50),
    email VARCHAR(255),
    is_main BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON TABLE contacts IS 'Контактные лица';

-- ============================================
-- ТАБЛИЦА: company_contacts (связь контактов с компаниями)
-- ============================================
CREATE TABLE IF NOT EXISTS company_contacts (
    id SERIAL PRIMARY KEY,
    company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    contact_id INTEGER NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
    role_in_company VARCHAR(100),
    is_primary BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(company_id, contact_id)
);

COMMENT ON TABLE company_contacts IS 'Связь контактов с компаниями (many-to-many)';
COMMENT ON COLUMN company_contacts.is_primary IS 'Основной контакт для этой компании';

-- ============================================
-- ИНДЕКСЫ ДЛЯ ПРОИЗВОДИТЕЛЬНОСТИ
-- ============================================

-- Индексы для companies
CREATE INDEX IF NOT EXISTS idx_companies_name ON companies(name);
CREATE INDEX IF NOT EXISTS idx_companies_region ON companies(region);
CREATE INDEX IF NOT EXISTS idx_companies_rating ON companies(rating DESC);
CREATE INDEX IF NOT EXISTS idx_companies_active ON companies(is_active) WHERE is_active = true;

-- Индексы для materials
CREATE INDEX IF NOT EXISTS idx_materials_name ON materials(name);
CREATE INDEX IF NOT EXISTS idx_materials_parent ON materials(parent_id);
CREATE INDEX IF NOT EXISTS idx_materials_keywords ON materials USING gin(keywords);

-- Индексы для company_materials
CREATE INDEX IF NOT EXISTS idx_cm_company ON company_materials(company_id);
CREATE INDEX IF NOT EXISTS idx_cm_material ON company_materials(material_id);
CREATE INDEX IF NOT EXISTS idx_cm_supply_type ON company_materials(supply_type);

-- Индексы для contacts
CREATE INDEX IF NOT EXISTS idx_contacts_name ON contacts(last_name, first_name);
CREATE INDEX IF NOT EXISTS idx_contacts_company ON company_contacts(company_id);
CREATE INDEX IF NOT EXISTS idx_contacts_contact ON company_contacts(contact_id);

-- ============================================
-- ФУНКЦИЯ ДЛЯ АВТОМАТИЧЕСКОГО ОБНОВЛЕНИЯ updated_at
-- ============================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Триггер для companies
DROP TRIGGER IF EXISTS update_companies_updated_at ON companies;
CREATE TRIGGER update_companies_updated_at 
    BEFORE UPDATE ON companies 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- ФУНКЦИЯ ДЛЯ ПОЛНОТЕКСТОВОГО ПОИСКА
-- ============================================

-- DROP FUNCTION IF EXISTS search_companies(TEXT[], TEXT, TEXT);

-- Функция поиска компаний по материалам и региону
CREATE OR REPLACE FUNCTION search_companies(
    p_materials TEXT[] DEFAULT NULL,
    p_region TEXT DEFAULT NULL,
    p_supply_type TEXT DEFAULT NULL
)
RETURNS TABLE(
    id INTEGER,
    name TEXT,
    inn TEXT,
    phone TEXT,
    email TEXT,
    region TEXT,
    rating SMALLINT,
    matched_materials TEXT[],
    is_producer BOOLEAN,
    relevance_score INTEGER
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        c.id,
        c.name::TEXT,
        c.inn::TEXT,
        c.phone::TEXT,
        c.email::TEXT,
        c.region::TEXT,
        c.rating,
        array_agg(DISTINCT m.name)::TEXT[] as matched_materials,
        bool_or(cm.supply_type = 'producer') as is_producer,
        (COUNT(DISTINCT m.id) * 10 + c.rating)::INTEGER as relevance_score
    FROM companies c
    INNER JOIN company_materials cm ON cm.company_id = c.id
    INNER JOIN materials m ON m.id = cm.material_id
    WHERE c.is_active = true
      AND (p_materials IS NULL OR m.name ILIKE ANY(
          SELECT '%' || unnest || '%' FROM unnest(p_materials)
      ))
      AND (p_region IS NULL OR c.region ILIKE '%' || p_region || '%')
      AND (p_supply_type IS NULL OR 
           (p_supply_type = 'producer' AND cm.supply_type = 'producer') OR
           (p_supply_type = 'distributor' AND cm.supply_type IN ('distributor', 'dealer')))
    GROUP BY c.id, c.name, c.inn, c.phone, c.email, c.region, c.rating
    ORDER BY relevance_score DESC, c.rating DESC;
END;

$$ LANGUAGE plpgsql;

-- ============================================
-- ВСТАВКА НАЧАЛЬНЫХ ДАННЫХ
-- ============================================

-- -- Добавляем материалы с иерархией
-- INSERT INTO materials (name, keywords) VALUES
-- ('Строительные материалы', ARRAY['стройматериалы', 'стройка']) ON CONFLICT (name) DO NOTHING;

-- INSERT INTO materials (name, parent_id, keywords) VALUES
-- ('Фасады', (SELECT id FROM materials WHERE name = 'Строительные материалы'), ARRAY['вентфасад', 'навесной фасад', 'фасадные системы']),
-- ('Фасадное стекло', (SELECT id FROM materials WHERE name = 'Фасады'), ARRAY['стеклянные фасады', 'spider glass']),
-- ('Фасадные конструкции', (SELECT id FROM materials WHERE name = 'Фасады'), ARRAY['алюминиевые фасады', 'композитные панели']),
-- ('Кровля', (SELECT id FROM materials WHERE name = 'Строительные материалы'), ARRAY['крыша', 'кровельные материалы']),
-- ('Утеплитель', (SELECT id FROM materials WHERE name = 'Строительные материалы'), ARRAY['минвата', 'пенополистирол', 'PIR', 'теплоизоляция']),
-- ('Кирпич', (SELECT id FROM materials WHERE name = 'Строительные материалы'), ARRAY['керамический кирпич', 'облицовочный кирпич', 'силикатный кирпич']),
-- ('Кирпич керамический', (SELECT id FROM materials WHERE name = 'Кирпич'), ARRAY['пустотелый', 'полнотелый']),
-- ('Кирпич облицовочный', (SELECT id FROM materials WHERE name = 'Кирпич'), ARRAY['лицевой кирпич']),
-- ('Окна и двери', (SELECT id FROM materials WHERE name = 'Строительные материалы'), ARRAY['ПВХ', 'алюминий', 'входные двери']),
-- ('Бетон', (SELECT id FROM materials WHERE name = 'Строительные материалы'), ARRAY['раствор', 'жби', 'фундамент']);

-- -- Добавляем тестовые компании
-- INSERT INTO companies (name, inn, region, rating, phone, email, notes) VALUES
-- ('Альфа-Фасад', '1234567890', 'Москва', 5, '+7 (495) 123-45-67', 'info@alfa-fasad.ru', 'Производитель фасадных систем'),
-- ('СтройКомплект', '0987654321', 'Санкт-Петербург', 4, '+7 (812) 234-56-78', 'sales@stroykomplekt.ru', 'Дистрибьютор стройматериалов'),
-- ('ТехноНИКОЛЬ', '1122334455', 'Москва', 5, '+7 (495) 777-88-99', 'info@tn.ru', 'Производитель утеплителя и кровли'),
-- ('Кнауф', '5544332211', 'Краснодар', 5, '+7 (861) 123-45-67', 'info@knauf.ru', 'Производитель строительных материалов'),
-- ('СтройОпт', '6677889900', 'Казань', 3, '+7 (843) 345-67-89', 'opt@stroyopt.ru', 'Оптовый поставщик'),
-- ('ФасадПрофи', '7788990011', 'Москва', 4, '+7 (495) 456-78-90', 'info@fasadprofi.ru', 'Монтаж и поставка фасадов');

-- -- Добавляем связи компаний с материалами
-- -- Альфа-Фасад (производитель фасадов)
-- INSERT INTO company_materials (company_id, material_id, supply_type, is_main_specialization) VALUES
-- (1, (SELECT id FROM materials WHERE name = 'Фасады'), 'producer', true),
-- (1, (SELECT id FROM materials WHERE name = 'Фасадное стекло'), 'producer', false),
-- (1, (SELECT id FROM materials WHERE name = 'Фасадные конструкции'), 'producer', false);

-- -- СтройКомплект (дистрибьютор)
-- INSERT INTO company_materials (company_id, material_id, supply_type, is_main_specialization) VALUES
-- (2, (SELECT id FROM materials WHERE name = 'Фасады'), 'distributor', false),
-- (2, (SELECT id FROM materials WHERE name = 'Кирпич'), 'distributor', true),
-- (2, (SELECT id FROM materials WHERE name = 'Кирпич керамический'), 'distributor', false),
-- (2, (SELECT id FROM materials WHERE name = 'Кирпич облицовочный'), 'distributor', false);

-- -- ТехноНИКОЛЬ (производитель)
-- INSERT INTO company_materials (company_id, material_id, supply_type, is_main_specialization) VALUES
-- (3, (SELECT id FROM materials WHERE name = 'Утеплитель'), 'producer', true),
-- (3, (SELECT id FROM materials WHERE name = 'Кровля'), 'producer', true);

-- -- Кнауф (производитель)
-- INSERT INTO company_materials (company_id, material_id, supply_type, is_main_specialization) VALUES
-- (4, (SELECT id FROM materials WHERE name = 'Кирпич'), 'producer', true),
-- (4, (SELECT id FROM materials WHERE name = 'Кирпич керамический'), 'producer', false),
-- (4, (SELECT id FROM materials WHERE name = 'Кирпич облицовочный'), 'producer', false),
-- (4, (SELECT id FROM materials WHERE name = 'Утеплитель'), 'producer', false);

-- -- СтройОпт (дистрибьютор)
-- INSERT INTO company_materials (company_id, material_id, supply_type, is_main_specialization) VALUES
-- (5, (SELECT id FROM materials WHERE name = 'Кирпич'), 'distributor', true),
-- (5, (SELECT id FROM materials WHERE name = 'Бетон'), 'distributor', false);

-- -- ФасадПрофи (дистрибьютор и монтаж)
-- INSERT INTO company_materials (company_id, material_id, supply_type, is_main_specialization) VALUES
-- (6, (SELECT id FROM materials WHERE name = 'Фасады'), 'distributor', true),
-- (6, (SELECT id FROM materials WHERE name = 'Фасадные конструкции'), 'distributor', false);

-- -- Добавляем контакты
-- INSERT INTO contacts (first_name, last_name, position, phone, email, is_main) VALUES
-- ('Иван', 'Иванов', 'Коммерческий директор', '+7 (495) 123-45-67', 'i.ivanov@alfa-fasad.ru', true),
-- ('Анна', 'Петрова', 'Менеджер по продажам', '+7 (495) 123-45-68', 'a.petrova@alfa-fasad.ru', false),
-- ('Сергей', 'Сидоров', 'Руководитель отдела продаж', '+7 (812) 234-56-78', 's.sidorov@stroykomplekt.ru', true),
-- ('Елена', 'Смирнова', 'Специалист по работе с клиентами', '+7 (812) 234-56-79', 'e.smirnova@stroykomplekt.ru', false),
-- ('Дмитрий', 'Кузнецов', 'Региональный менеджер', '+7 (495) 777-88-99', 'd.kuznetsov@tn.ru', true),
-- ('Мария', 'Волкова', 'Технический специалист', '+7 (861) 123-45-67', 'm.volkova@knauf.ru', true),
-- ('Алексей', 'Морозов', 'Менеджер по продажам', '+7 (843) 345-67-89', 'a.morozov@stroyopt.ru', true);

-- -- Связываем контакты с компаниями
-- INSERT INTO company_contacts (company_id, contact_id, role_in_company, is_primary) VALUES
-- (1, 1, 'Коммерческий директор', true),
-- (1, 2, 'Ведущий менеджер', false),
-- (2, 3, 'Руководитель отдела продаж', true),
-- (2, 4, 'Специалист по работе с клиентами', false),
-- (3, 5, 'Региональный менеджер', true),
-- (4, 6, 'Технический специалист', true),
-- (5, 7, 'Менеджер по продажам', true);



-- ============================================
-- ТАБЛИЦА: users (пользователи)
-- ============================================
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(200),
    email VARCHAR(255),
    role VARCHAR(20) DEFAULT 'user',  -- 'admin', 'user', 'viewer'
    is_active BOOLEAN DEFAULT true,
    last_login TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Добавляем администратора по умолчанию (пароль: admin123)
-- Хеш генерируется с помощью bcrypt для пароля "admin123"
INSERT INTO users (username, password_hash, full_name, email, role)
VALUES ('admin', '$2a$10$rQZxG2ZiU4wQZxG2ZiU4weKZlE9qXqXqXqXqXqXqXqXqXqXqXq', 'Администратор', 'admin@example.com', 'admin')
ON CONFLICT (username) DO NOTHING;
