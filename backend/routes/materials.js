const express = require("express");
const router = express.Router();

/**
 * GET /api/materials
 * Получить все материалы с иерархической структурой
 *
 * Используется рекурсивный Common Table Expression (WITH RECURSIVE)
 * для построения дерева категорий
 */
router.get("/", async (req, res) => {
  try {
    const db = req.app.get("db");

    // WITH RECURSIVE - рекурсивный запрос для построения дерева
    const { rows } = await db.query(`
            WITH RECURSIVE material_tree AS (
                -- Базовый запрос: корневые элементы (без родителя)
                SELECT 
                    id, 
                    name, 
                    parent_id, 
                    keywords,
                    is_active,
                    created_at,
                    0 as level,                    -- уровень вложенности
                    ARRAY[id] as path,             -- массив ID для сортировки
                    name::text as path_name        -- текстовый путь
                FROM materials
                WHERE parent_id IS NULL AND is_active = true
                
                UNION ALL
                
                -- Рекурсивный запрос: дочерние элементы
                SELECT 
                    m.id, 
                    m.name, 
                    m.parent_id, 
                    m.keywords,
                    m.is_active,
                    m.created_at,
                    mt.level + 1,                  -- увеличиваем уровень
                    mt.path || m.id,               -- добавляем ID в путь
                    mt.path_name || ' → ' || m.name -- строим текстовый путь
                FROM materials m
                INNER JOIN material_tree mt ON m.parent_id = mt.id
                WHERE m.is_active = true
            )
            SELECT * FROM material_tree 
            ORDER BY path  -- сортируем по пути для правильного порядка
        `);

    res.json(rows);
  } catch (err) {
    console.error("Ошибка при получении материалов:", err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/materials/:id
 * Получить материал по ID с его дочерними элементами
 */
router.get("/:id", async (req, res) => {
  try {
    const db = req.app.get("db");
    const { id } = req.params;

    const { rows } = await db.query(
      `
            SELECT m.*,
                   json_agg(
                       jsonb_build_object('id', c.id, 'name', c.name)
                   ) FILTER (WHERE c.id IS NOT NULL) as children
            FROM materials m
            LEFT JOIN materials c ON c.parent_id = m.id AND c.is_active = true
            WHERE m.id = $1 AND m.is_active = true
            GROUP BY m.id
        `,
      [id],
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Материал не найден" });
    }

    res.json(rows[0]);
  } catch (err) {
    console.error("Ошибка при получении материала:", err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/materials
 * Создать новый материал
 */
router.post("/", async (req, res) => {
  try {
    const db = req.app.get("db");
    const { name, parent_id = null, keywords = [] } = req.body;

    // Валидация: название обязательно
    if (!name || name.trim() === "") {
      return res.status(400).json({ error: "Название материала обязательно" });
    }

    // Проверяем уникальность названия
    const existing = await db.query(
      "SELECT id FROM materials WHERE name = $1",
      [name],
    );
    if (existing.rows.length > 0) {
      return res
        .status(400)
        .json({ error: "Материал с таким названием уже существует" });
    }

    // Вставляем новый материал
    const { rows } = await db.query(
      `
            INSERT INTO materials (name, parent_id, keywords)
            VALUES ($1, $2, $3)
            RETURNING *
        `,
      [name, parent_id, keywords],
    );

    res.status(201).json(rows[0]);
  } catch (err) {
    console.error("Ошибка при создании материала:", err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * PUT /api/materials/:id
 * Обновить материал
 */
router.put("/:id", async (req, res) => {
  try {
    const db = req.app.get("db");
    const { id } = req.params;
    const { name, parent_id, keywords, is_active } = req.body;

    // Проверяем существование материала
    const existing = await db.query("SELECT id FROM materials WHERE id = $1", [
      id,
    ]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: "Материал не найден" });
    }

    // Проверяем, не пытаемся ли сделать материал родителем самого себя
    if (parent_id === parseInt(id)) {
      return res
        .status(400)
        .json({ error: "Материал не может быть родителем самого себя" });
    }

    // Обновляем
    const { rows } = await db.query(
      `
            UPDATE materials 
            SET name = COALESCE($1, name),
                parent_id = $2,
                keywords = COALESCE($3, keywords),
                is_active = COALESCE($4, is_active)
            WHERE id = $5
            RETURNING *
        `,
      [name, parent_id, keywords, is_active, id],
    );

    res.json(rows[0]);
  } catch (err) {
    console.error("Ошибка при обновлении материала:", err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * DELETE /api/materials/:id
 * Удалить материал (физическое удаление)
 */
router.delete("/:id", async (req, res) => {
  try {
    const db = req.app.get("db");
    const { id } = req.params;

    // Проверяем наличие дочерних материалов
    const children = await db.query(
      "SELECT id FROM materials WHERE parent_id = $1",
      [id],
    );
    if (children.rows.length > 0) {
      return res.status(400).json({
        error:
          "Нельзя удалить категорию, у которой есть подкатегории. Сначала удалите или переместите их.",
      });
    }

    // Удаляем
    const { rows } = await db.query(
      `
            DELETE FROM materials WHERE id = $1 RETURNING *
        `,
      [id],
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Материал не найден" });
    }

    res.json({ message: "Материал удален", id: rows[0].id });
  } catch (err) {
    console.error("Ошибка при удалении материала:", err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
