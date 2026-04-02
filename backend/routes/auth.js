// ============================================
// МАРШРУТЫ АУТЕНТИФИКАЦИИ
// ============================================
// Файл: backend/routes/auth.js

const express = require("express");
const bcrypt = require("bcryptjs");
const router = express.Router();
const { generateToken, authenticate } = require("../middleware/auth");

// Количество раундов хеширования bcrypt
const SALT_ROUNDS = 10;

// ============================================
// POST /api/auth/login
// Вход в систему (доступен всем)
// ============================================
router.post("/login", async (req, res) => {
  try {
    const db = req.app.get("db");
    const { username, password } = req.body;

    // Валидация
    if (!username || !password) {
      return res.status(400).json({
        error: "Имя пользователя и пароль обязательны",
      });
    }

    // Поиск пользователя
    const result = await db.query(
      "SELECT id, username, password_hash, full_name, email, role, is_active FROM users WHERE username = $1",
      [username],
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        error: "Неверное имя пользователя или пароль",
      });
    }

    const user = result.rows[0];

    // Проверка активности пользователя
    if (!user.is_active) {
      return res.status(401).json({
        error: "Учетная запись деактивирована. Обратитесь к администратору.",
      });
    }

    // Проверка пароля
    const isValidPassword = await bcrypt.compare(password, user.password_hash);

    if (!isValidPassword) {
      return res.status(401).json({
        error: "Неверное имя пользователя или пароль",
      });
    }

    // Обновляем время последнего входа
    await db.query(
      "UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = $1",
      [user.id],
    );

    // Генерируем токен
    const token = generateToken(user.id, user.username, user.role);

    // Отправляем ответ (без хеша пароля)
    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        username: user.username,
        full_name: user.full_name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    console.error("Ошибка при входе:", err);
    res.status(500).json({ error: "Внутренняя ошибка сервера" });
  }
});

// ============================================
// POST /api/auth/register
// Регистрация нового пользователя (доступна всем, но с ограничениями)
// ============================================
router.post("/register", async (req, res) => {
  try {
    const db = req.app.get("db");
    const { username, password, full_name, email, role = "user" } = req.body;

    // Валидация
    if (!username || !password) {
      return res.status(400).json({
        error: "Имя пользователя и пароль обязательны",
      });
    }

    if (username.length < 3) {
      return res.status(400).json({
        error: "Имя пользователя должно содержать не менее 3 символов",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        error: "Пароль должен содержать не менее 6 символов",
      });
    }

    if (email && !isValidEmail(email)) {
      return res.status(400).json({
        error: "Неверный формат email",
      });
    }

    // Проверяем, существует ли пользователь
    const existingUser = await db.query(
      "SELECT id FROM users WHERE username = $1",
      [username],
    );

    if (existingUser.rows.length > 0) {
      return res.status(400).json({
        error: "Пользователь с таким именем уже существует",
      });
    }

    // Проверяем email на уникальность (если указан)
    if (email) {
      const existingEmail = await db.query(
        "SELECT id FROM users WHERE email = $1",
        [email],
      );
      if (existingEmail.rows.length > 0) {
        return res.status(400).json({
          error: "Пользователь с таким email уже существует",
        });
      }
    }

    // Хешируем пароль
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    // Создаем пользователя
    const result = await db.query(
      `INSERT INTO users (username, password_hash, full_name, email, role, is_active)
             VALUES ($1, $2, $3, $4, $5, true)
             RETURNING id, username, full_name, email, role, created_at`,
      [username, passwordHash, full_name || null, email || null, role],
    );

    res.status(201).json({
      success: true,
      user: result.rows[0],
      message: "Пользователь успешно создан. Теперь вы можете войти в систему.",
    });
  } catch (err) {
    console.error("Ошибка при регистрации:", err);
    res.status(500).json({ error: "Внутренняя ошибка сервера" });
  }
});

// ============================================
// GET /api/auth/me
// Получение информации о текущем пользователе (требует авторизации)
// ============================================
router.get("/me", authenticate, async (req, res) => {
  try {
    const db = req.app.get("db");

    const result = await db.query(
      `SELECT id, username, full_name, email, role, is_active, last_login, created_at 
             FROM users WHERE id = $1`,
      [req.user.id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Пользователь не найден" });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error("Ошибка при получении информации:", err);
    res.status(500).json({ error: "Внутренняя ошибка сервера" });
  }
});

// ============================================
// POST /api/auth/change-password
// Смена пароля (требует авторизации)
// ============================================
router.post("/change-password", authenticate, async (req, res) => {
  try {
    const db = req.app.get("db");
    const { oldPassword, newPassword } = req.body;

    if (!oldPassword || !newPassword) {
      return res.status(400).json({
        error: "Старый и новый пароль обязательны",
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        error: "Новый пароль должен содержать не менее 6 символов",
      });
    }

    if (oldPassword === newPassword) {
      return res.status(400).json({
        error: "Новый пароль должен отличаться от старого",
      });
    }

    // Получаем текущий хеш пароля
    const result = await db.query(
      "SELECT password_hash FROM users WHERE id = $1",
      [req.user.id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Пользователь не найден" });
    }

    // Проверяем старый пароль
    const isValid = await bcrypt.compare(
      oldPassword,
      result.rows[0].password_hash,
    );

    if (!isValid) {
      return res.status(401).json({ error: "Неверный старый пароль" });
    }

    // Хешируем новый пароль
    const newPasswordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);

    // Обновляем пароль
    await db.query(
      "UPDATE users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2",
      [newPasswordHash, req.user.id],
    );

    res.json({
      success: true,
      message: "Пароль успешно изменен",
    });
  } catch (err) {
    console.error("Ошибка при смене пароля:", err);
    res.status(500).json({ error: "Внутренняя ошибка сервера" });
  }
});

// ============================================
// POST /api/auth/logout
// Выход из системы (требует авторизации)
// ============================================
router.post("/logout", authenticate, async (req, res) => {
  // На сервере ничего не храним, просто подтверждаем
  res.json({
    success: true,
    message: "Выход выполнен",
  });
});

// ============================================
// GET /api/auth/users (только для администратора)
// Получение списка всех пользователей
// ============================================
router.get("/users", authenticate, async (req, res) => {
  try {
    // Проверяем права администратора
    if (req.user.role !== "admin") {
      return res.status(403).json({
        error: "Доступ запрещен. Требуются права администратора.",
      });
    }

    const db = req.app.get("db");

    const result = await db.query(
      `SELECT id, username, full_name, email, role, is_active, last_login, created_at 
             FROM users 
             ORDER BY created_at DESC`,
    );

    res.json(result.rows);
  } catch (err) {
    console.error("Ошибка при получении списка пользователей:", err);
    res.status(500).json({ error: "Внутренняя ошибка сервера" });
  }
});

// ============================================
// PUT /api/auth/users/:id (только для администратора)
// Обновление информации о пользователе
// ============================================
router.put("/users/:id", authenticate, async (req, res) => {
  try {
    // Проверяем права администратора
    if (req.user.role !== "admin") {
      return res.status(403).json({
        error: "Доступ запрещен. Требуются права администратора.",
      });
    }

    const db = req.app.get("db");
    const { id } = req.params;
    const { full_name, email, role, is_active } = req.body;

    // Нельзя изменять самого себя через этот эндпоинт
    if (parseInt(id) === req.user.id) {
      return res.status(400).json({
        error: "Нельзя изменять свою учетную запись через этот эндпоинт",
      });
    }

    const result = await db.query(
      `UPDATE users 
             SET full_name = COALESCE($1, full_name),
                 email = COALESCE($2, email),
                 role = COALESCE($3, role),
                 is_active = COALESCE($4, is_active),
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $5
             RETURNING id, username, full_name, email, role, is_active`,
      [full_name, email, role, is_active, id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Пользователь не найден" });
    }

    res.json({
      success: true,
      user: result.rows[0],
      message: "Данные пользователя обновлены",
    });
  } catch (err) {
    console.error("Ошибка при обновлении пользователя:", err);
    res.status(500).json({ error: "Внутренняя ошибка сервера" });
  }
});

// ============================================
// DELETE /api/auth/users/:id (только для администратора)
// Удаление пользователя
// ============================================
router.delete("/users/:id", authenticate, async (req, res) => {
  try {
    // Проверяем права администратора
    if (req.user.role !== "admin") {
      return res.status(403).json({
        error: "Доступ запрещен. Требуются права администратора.",
      });
    }

    const db = req.app.get("db");
    const { id } = req.params;

    // Нельзя удалять самого себя
    if (parseInt(id) === req.user.id) {
      return res.status(400).json({
        error: "Нельзя удалить свою учетную запись",
      });
    }

    const result = await db.query(
      "DELETE FROM users WHERE id = $1 RETURNING id, username",
      [id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Пользователь не найден" });
    }

    res.json({
      success: true,
      message: `Пользователь "${result.rows[0].username}" удален`,
    });
  } catch (err) {
    console.error("Ошибка при удалении пользователя:", err);
    res.status(500).json({ error: "Внутренняя ошибка сервера" });
  }
});

// ============================================
// POST /api/auth/reset-password (только для администратора)
// Сброс пароля пользователя
// ============================================
router.post("/reset-password", authenticate, async (req, res) => {
  try {
    // Проверяем права администратора
    if (req.user.role !== "admin") {
      return res.status(403).json({
        error: "Доступ запрещен. Требуются права администратора.",
      });
    }

    const db = req.app.get("db");
    const { username, newPassword } = req.body;

    if (!username || !newPassword) {
      return res.status(400).json({
        error: "Имя пользователя и новый пароль обязательны",
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        error: "Новый пароль должен содержать не менее 6 символов",
      });
    }

    // Проверяем существование пользователя
    const userResult = await db.query(
      "SELECT id FROM users WHERE username = $1",
      [username],
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: "Пользователь не найден" });
    }

    // Хешируем новый пароль
    const newPasswordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);

    // Обновляем пароль
    await db.query(
      "UPDATE users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE username = $2",
      [newPasswordHash, username],
    );

    res.json({
      success: true,
      message: `Пароль для пользователя "${username}" успешно сброшен`,
    });
  } catch (err) {
    console.error("Ошибка при сбросе пароля:", err);
    res.status(500).json({ error: "Внутренняя ошибка сервера" });
  }
});

// ============================================
// ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// ============================================

/**
 * Проверка корректности email
 */
function isValidEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

module.exports = router;
