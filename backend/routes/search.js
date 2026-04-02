const express = require("express");
const router = express.Router();

/**
 * POST /api/search
 * Поиск поставщиков по материалам, ключевым словам, региону и типу
 */
router.post("/", async (req, res) => {
  try {
    const db = req.app.get("db");
    const { materials = [], region = null, supply_type = null } = req.body;

    if (materials.length === 0) {
      return res
        .status(400)
        .json({ error: "Укажите хотя бы один материал для поиска" });
    }

    // Вызываем функцию поиска
    const { rows } = await db.query(
      `
            SELECT * FROM search_companies($1, $2, $3)
        `,
      [materials, region, supply_type],
    );

    // Для каждой компании получаем полные контакты
    const results = [];
    for (const company of rows) {
      const contactsResult = await db.query(
        `
                SELECT 
                    cont.id,
                    cont.first_name,
                    cont.last_name,
                    cont.position,
                    cont.phone,
                    cont.email,
                    cc.role_in_company,
                    cc.is_primary
                FROM contacts cont
                JOIN company_contacts cc ON cc.contact_id = cont.id
                WHERE cc.company_id = $1
                ORDER BY cc.is_primary DESC
            `,
        [company.id],
      );

      results.push({
        id: company.id,
        name: company.name,
        inn: company.inn,
        phone: company.phone,
        email: company.email,
        region: company.region,
        rating: company.rating,
        matched_materials: company.materials_found || [],
        is_producer: company.producer_flag || false,
        relevance_score: company.relevance_score,
        contacts: contactsResult.rows,
      });
    }

    res.json(results);
  } catch (err) {
    console.error("Ошибка при поиске:", err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/search/suggest
 * Поиск подсказок для материалов (по названию и ключевым словам)
 */
router.get("/suggest", async (req, res) => {
  try {
    const db = req.app.get("db");
    const { q } = req.query;

    if (!q || q.length < 2) {
      return res.json([]);
    }

    const { rows } = await db.query(
      `
            SELECT DISTINCT
                m.id, 
                m.name, 
                m.keywords, 
                m.parent_id
            FROM materials m
            WHERE m.is_active = true
              AND (
                  m.name ILIKE $1 
                  OR EXISTS (
                      SELECT 1 FROM unnest(m.keywords) kw 
                      WHERE kw ILIKE $1
                  )
              )
            LIMIT 10
        `,
      [`%${q}%`],
    );

    res.json(rows);
  } catch (err) {
    console.error("Ошибка при получении подсказок:", err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
