const express = require("express");
const router = express.Router();

// ============================================
// GET /api/contacts - получить все контакты
// ============================================
router.get("/", async (req, res) => {
  try {
    const db = req.app.get("db");

    const { rows } = await db.query(`
            SELECT 
                c.*,
                COALESCE(
                    json_agg(
                        DISTINCT jsonb_build_object(
                            'id', comp.id,
                            'name', comp.name,
                            'role', cc.role_in_company,
                            'is_primary', cc.is_primary
                        )
                    ) FILTER (WHERE comp.id IS NOT NULL),
                    '[]'::json
                ) as companies
            FROM contacts c
            LEFT JOIN company_contacts cc ON cc.contact_id = c.id
            LEFT JOIN companies comp ON comp.id = cc.company_id AND comp.is_active = true
            GROUP BY c.id
            ORDER BY c.last_name, c.first_name
        `);

    res.json(rows);
  } catch (err) {
    console.error("Ошибка при получении контактов:", err);
    res.status(500).json({ error: err.message });
  }
});

// ============================================
// GET /api/contacts/:id - получить контакт по ID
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
                            'id', comp.id,
                            'name', comp.name,
                            'role', cc.role_in_company,
                            'is_primary', cc.is_primary
                        )
                    ) FILTER (WHERE comp.id IS NOT NULL),
                    '[]'::json
                ) as companies
            FROM contacts c
            LEFT JOIN company_contacts cc ON cc.contact_id = c.id
            LEFT JOIN companies comp ON comp.id = cc.company_id AND comp.is_active = true
            WHERE c.id = $1
            GROUP BY c.id
        `,
      [id],
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Контакт не найден" });
    }

    res.json(rows[0]);
  } catch (err) {
    console.error("Ошибка при получении контакта:", err);
    res.status(500).json({ error: err.message });
  }
});

// ============================================
// POST /api/contacts - создать новый контакт
// ============================================
router.post("/", async (req, res) => {
  const client = await req.app.get("db").connect();

  try {
    await client.query("BEGIN");

    const {
      first_name,
      last_name,
      middle_name,
      position,
      phone,
      email,
      is_main,
      companies = [], // массив компаний [{ id, role, is_primary }]
    } = req.body;

    if (!first_name || first_name.trim() === "") {
      return res.status(400).json({ error: "Имя обязательно" });
    }

    // Вставляем контакт
    const { rows } = await client.query(
      `
            INSERT INTO contacts (first_name, last_name, middle_name, position, phone, email, is_main)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING *
        `,
      [
        first_name,
        last_name,
        middle_name,
        position,
        phone,
        email,
        is_main || false,
      ],
    );

    const contactId = rows[0].id;

    // Добавляем связи с компаниями
    for (const comp of companies) {
      if (comp.id) {
        await client.query(
          `
                    INSERT INTO company_contacts (company_id, contact_id, role_in_company, is_primary)
                    VALUES ($1, $2, $3, $4)
                    ON CONFLICT (company_id, contact_id) DO UPDATE SET
                        role_in_company = EXCLUDED.role_in_company,
                        is_primary = EXCLUDED.is_primary
                `,
          [comp.id, contactId, comp.role || position, comp.is_primary || false],
        );
      }
    }

    await client.query("COMMIT");
    res.status(201).json(rows[0]);
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Ошибка при создании контакта:", err);
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// ============================================
// PUT /api/contacts/:id - обновить контакт
// ============================================
router.put("/:id", async (req, res) => {
  const client = await req.app.get("db").connect();

  try {
    await client.query("BEGIN");

    const { id } = req.params;
    const {
      first_name,
      last_name,
      middle_name,
      position,
      phone,
      email,
      is_main,
      companies = [],
    } = req.body;

    // Обновляем контакт
    const { rows } = await client.query(
      `
            UPDATE contacts 
            SET first_name = COALESCE($1, first_name),
                last_name = COALESCE($2, last_name),
                middle_name = COALESCE($3, middle_name),
                position = COALESCE($4, position),
                phone = COALESCE($5, phone),
                email = COALESCE($6, email),
                is_main = COALESCE($7, is_main)
            WHERE id = $8
            RETURNING *
        `,
      [first_name, last_name, middle_name, position, phone, email, is_main, id],
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Контакт не найден" });
    }

    // Обновляем связи с компаниями
    await client.query("DELETE FROM company_contacts WHERE contact_id = $1", [
      id,
    ]);

    for (const comp of companies) {
      if (comp.id) {
        await client.query(
          `
                    INSERT INTO company_contacts (company_id, contact_id, role_in_company, is_primary)
                    VALUES ($1, $2, $3, $4)
                `,
          [comp.id, id, comp.role || position, comp.is_primary || false],
        );
      }
    }

    await client.query("COMMIT");
    res.json(rows[0]);
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Ошибка при обновлении контакта:", err);
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// ============================================
// DELETE /api/contacts/:id - удалить контакт
// ============================================
router.delete("/:id", async (req, res) => {
  const client = await req.app.get("db").connect();

  try {
    await client.query("BEGIN");

    const { id } = req.params;

    // Удаляем связи с компаниями
    await client.query("DELETE FROM company_contacts WHERE contact_id = $1", [
      id,
    ]);

    // Удаляем контакт
    const { rows } = await client.query(
      `
            DELETE FROM contacts WHERE id = $1 RETURNING *
        `,
      [id],
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Контакт не найден" });
    }

    await client.query("COMMIT");
    res.json({ message: "Контакт удален", id: rows[0].id });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Ошибка при удалении контакта:", err);
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

module.exports = router;
