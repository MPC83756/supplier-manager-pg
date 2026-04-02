// ============================================
// ПОДКЛЮЧЕНИЕ МОДУЛЕЙ
// ============================================

// express.Router() - создает отдельный роутер для группировки маршрутов
const express = require("express");
const router = express.Router();

const { authenticate } = require("../middleware/auth");

// ============================================
// GET /api/companies - получить список всех компаний
// ============================================
// async - асинхронная функция, т.к. работаем с БД
router.get("/", authenticate, async (req, res) => {
  try {
    const db = req.app.get("db");

    const { rows } = await db.query(`
            SELECT 
                c.*,
                COALESCE(
                    json_agg(
                        DISTINCT jsonb_build_object(
                            'id', m.id,
                            'name', m.name,
                            'supply_type', cm.supply_type,
                            'is_main', cm.is_main_specialization
                        )
                    ) FILTER (WHERE m.id IS NOT NULL),
                    '[]'::json
                ) as materials,
                COALESCE(
                    json_agg(
                        DISTINCT jsonb_build_object(
                            'id', cont.id,
                            'first_name', cont.first_name,
                            'last_name', cont.last_name,
                            'middle_name', cont.middle_name,
                            'position', cont.position,
                            'phone', cont.phone,
                            'email', cont.email,
                            'role_in_company', cc.role_in_company,
                            'is_primary', cc.is_primary
                        )
                    ) FILTER (WHERE cont.id IS NOT NULL),
                    '[]'::json
                ) as contacts
            FROM companies c
            LEFT JOIN company_materials cm ON cm.company_id = c.id
            LEFT JOIN materials m ON m.id = cm.material_id
            LEFT JOIN company_contacts cc ON cc.company_id = c.id
            LEFT JOIN contacts cont ON cont.id = cc.contact_id
            WHERE c.is_active = true
            GROUP BY c.id
            ORDER BY c.rating DESC, c.name
        `);

    res.json(rows);
  } catch (err) {
    console.error("Ошибка при получении компаний:", err);
    res.status(500).json({ error: err.message });
  }
});

// ============================================
// GET /api/companies/:id - получить одну компанию по ID
// ============================================
router.get("/:id", async (req, res) => {
  try {
    const db = req.app.get("db");
    const { id } = req.params;

    const { rows } = await db.query(
      `
            SELECT 
                c.*,
                COALESCE(
                    json_agg(
                        DISTINCT jsonb_build_object(
                            'id', m.id,
                            'name', m.name,
                            'supply_type', cm.supply_type,
                            'is_main', cm.is_main_specialization
                        )
                    ) FILTER (WHERE m.id IS NOT NULL),
                    '[]'::json
                ) as materials,
                COALESCE(
                    json_agg(
                        DISTINCT jsonb_build_object(
                            'id', cont.id,
                            'first_name', cont.first_name,
                            'last_name', cont.last_name,
                            'middle_name', cont.middle_name,
                            'position', cont.position,
                            'phone', cont.phone,
                            'email', cont.email,
                            'role_in_company', cc.role_in_company,
                            'is_primary', cc.is_primary
                        )
                    ) FILTER (WHERE cont.id IS NOT NULL),
                    '[]'::json
                ) as contacts
            FROM companies c
            LEFT JOIN company_materials cm ON cm.company_id = c.id
            LEFT JOIN materials m ON m.id = cm.material_id
            LEFT JOIN company_contacts cc ON cc.company_id = c.id
            LEFT JOIN contacts cont ON cont.id = cc.contact_id
            WHERE c.id = $1 AND c.is_active = true
            GROUP BY c.id
        `,
      [id],
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Компания не найдена" });
    }

    res.json(rows[0]);
  } catch (err) {
    console.error("Ошибка при получении компании:", err);
    res.status(500).json({ error: err.message });
  }
});

// ============================================
// POST /api/companies - создать новую компанию
// ============================================
router.post("/", authenticate, async (req, res) => {
  // client - выделяем отдельное соединение для транзакции
  const client = await req.app.get("db").connect();

  try {
    // BEGIN - начало транзакции (все операции или выполнятся, или откатятся)
    await client.query("BEGIN");

    // req.body - данные из тела запроса (JSON)
    const {
      name, // название компании
      inn, // ИНН
      phone, // телефон
      email, // email
      website, // сайт
      region, // регион
      rating, // рейтинг
      notes, // примечания
      materials = [], // материалы (массив объектов)
      contacts = [], // контакты (массив объектов)
    } = req.body;

    // Вставляем компанию
    // RETURNING * - возвращаем вставленную запись (включая сгенерированный id)
    const { rows } = await client.query(
      `
            INSERT INTO companies (name, inn, phone, email, website, region, rating, notes)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING *
        `,
      [name, inn, phone, email, website, region, rating || 0, notes],
    );

    const companyId = rows[0].id;

    // Добавляем связи с материалами
    if (materials && materials.length > 0) {
      for (const mat of materials) {
        // ON CONFLICT - если такая связь уже есть, обновляем
        await client.query(
          `
                    INSERT INTO company_materials (company_id, material_id, supply_type, is_main_specialization)
                    VALUES ($1, $2, $3, $4)
                    ON CONFLICT (company_id, material_id) DO UPDATE SET
                        supply_type = EXCLUDED.supply_type,
                        is_main_specialization = EXCLUDED.is_main_specialization
                `,
          [companyId, mat.id, mat.supply_type, mat.is_main || false],
        );
      }
    }

    // Добавляем контакты
    if (contacts && contacts.length > 0) {
      for (const cont of contacts) {
        // Вставляем контакт
        const contactResult = await client.query(
          `
                    INSERT INTO contacts (first_name, last_name, position, phone, email, is_main)
                    VALUES ($1, $2, $3, $4, $5, $6)
                    RETURNING id
                `,
          [
            cont.first_name,
            cont.last_name,
            cont.position,
            cont.phone,
            cont.email,
            cont.is_primary || false,
          ],
        );

        const contactId = contactResult.rows[0].id;

        // Связываем с компанией
        await client.query(
          `
                    INSERT INTO company_contacts (company_id, contact_id, role_in_company, is_primary)
                    VALUES ($1, $2, $3, $4)
                `,
          [companyId, contactId, cont.position, cont.is_primary || false],
        );
      }
    }

    // COMMIT - подтверждаем транзакцию
    await client.query("COMMIT");

    // 201 Created - статус успешного создания
    res.status(201).json(rows[0]);
  } catch (err) {
    // ROLLBACK - откатываем транзакцию при ошибке
    await client.query("ROLLBACK");
    console.error("Ошибка при создании компании:", err);
    res.status(500).json({ error: err.message });
  } finally {
    // Освобождаем соединение обратно в пул
    client.release();
  }
});

// ============================================
// PUT /api/companies/:id - обновить компанию
// ============================================
router.put("/:id", authenticate, async (req, res) => {
  const client = await req.app.get("db").connect();

  try {
    await client.query("BEGIN");

    const { id } = req.params;
    const {
      name,
      inn,
      phone,
      email,
      website,
      region,
      rating,
      notes,
      materials = [],
      contacts = [],
    } = req.body;

    // Обновляем компанию
    const { rows } = await client.query(
      `
            UPDATE companies 
            SET name = $1, inn = $2, phone = $3, email = $4, website = $5, 
                region = $6, rating = $7, notes = $8, updated_at = CURRENT_TIMESTAMP
            WHERE id = $9 AND is_active = true
            RETURNING *
        `,
      [name, inn, phone, email, website, region, rating || 0, notes, id],
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Компания не найдена" });
    }

    // Обновляем материалы: удаляем старые, добавляем новые
    await client.query("DELETE FROM company_materials WHERE company_id = $1", [
      id,
    ]);

    if (materials && materials.length > 0) {
      for (const mat of materials) {
        await client.query(
          `
                    INSERT INTO company_materials (company_id, material_id, supply_type, is_main_specialization)
                    VALUES ($1, $2, $3, $4)
                `,
          [id, mat.id, mat.supply_type, mat.is_main || false],
        );
      }
    }

    // Обновляем контакты
    // Удаляем старые связи
    await client.query(`DELETE FROM company_contacts WHERE company_id = $1`, [
      id,
    ]);

    // Удаляем контакты, которые не привязаны к другим компаниям
    await client.query(`
            DELETE FROM contacts 
            WHERE id NOT IN (SELECT contact_id FROM company_contacts)
        `);

    // Добавляем новые контакты
    if (contacts && contacts.length > 0) {
      for (const cont of contacts) {
        let contactId;

        // Проверяем, существует ли уже такой контакт
        const existingContact = await client.query(
          `
                    SELECT id FROM contacts 
                    WHERE first_name = $1 AND last_name = $2 AND email = $3
                `,
          [cont.first_name, cont.last_name, cont.email],
        );

        if (existingContact.rows.length > 0) {
          contactId = existingContact.rows[0].id;
        } else {
          const contactResult = await client.query(
            `
                        INSERT INTO contacts (first_name, last_name, position, phone, email, is_main)
                        VALUES ($1, $2, $3, $4, $5, $6)
                        RETURNING id
                    `,
            [
              cont.first_name,
              cont.last_name,
              cont.position,
              cont.phone,
              cont.email,
              false,
            ],
          );
          contactId = contactResult.rows[0].id;
        }

        await client.query(
          `
                    INSERT INTO company_contacts (company_id, contact_id, role_in_company, is_primary)
                    VALUES ($1, $2, $3, $4)
                `,
          [id, contactId, cont.position, cont.is_primary || false],
        );
      }
    }

    await client.query("COMMIT");
    res.json(rows[0]);
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Ошибка при обновлении компании:", err);
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// ============================================
// DELETE /api/companies/:id - удалить компанию (мягкое удаление)
// ============================================
router.delete("/:id", authenticate, async (req, res) => {
  try {
    const db = req.app.get("db");
    const { id } = req.params;

    // Мягкое удаление - просто ставим флаг is_active = false
    // Данные остаются в БД, но не показываются в списках
    const { rows } = await db.query(
      `
            UPDATE companies SET is_active = false, updated_at = CURRENT_TIMESTAMP 
            WHERE id = $1 AND is_active = true
            RETURNING *
        `,
      [id],
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Компания не найдена" });
    }

    res.json({ message: "Компания удалена", id: rows[0].id });
  } catch (err) {
    console.error("Ошибка при удалении компании:", err);
    res.status(500).json({ error: err.message });
  }
});

// Экспортируем роутер для использования в server.js
module.exports = router;
