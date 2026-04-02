// ============================================
// MIDDLEWARE АУТЕНТИФИКАЦИИ
// ============================================

const jwt = require("jsonwebtoken");

// Секретный ключ для JWT (в реальном проекте хранить в .env)
const JWT_SECRET =
  process.env.JWT_SECRET || "your-super-secret-key-change-this-in-production";
const JWT_EXPIRES_IN = "24h"; // токен действителен 24 часа

/**
 * Генерация JWT токена
 */
function generateToken(userId, username, role) {
  return jwt.sign(
    {
      id: userId,
      username: username,
      role: role,
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN },
  );
}

/**
 * Проверка JWT токена
 */
function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (err) {
    return null;
  }
}

/**
 * Middleware: проверка аутентификации
 * Использовать для защищенных маршрутов
 */
function authenticate(req, res, next) {
  // Получаем токен из заголовка Authorization
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      error: "Не авторизован. Требуется токен доступа.",
    });
  }

  const token = authHeader.split(" ")[1];
  const decoded = verifyToken(token);

  if (!decoded) {
    return res.status(401).json({
      error: "Недействительный или просроченный токен.",
    });
  }

  // Добавляем информацию о пользователе в запрос
  req.user = decoded;
  next();
}

/**
 * Middleware: проверка роли администратора
 */
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({
      error: "Доступ запрещен. Требуются права администратора.",
    });
  }
  next();
}

/**
 * Middleware: опциональная аутентификация
 * (не требует токена, но если есть - добавляет пользователя)
 */
function optionalAuth(req, res, next) {
  const authHeader = req.headers.authorization;

  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.split(" ")[1];
    const decoded = verifyToken(token);
    if (decoded) {
      req.user = decoded;
    }
  }

  next();
}

module.exports = {
  generateToken,
  verifyToken,
  authenticate,
  requireAdmin,
  optionalAuth,
  JWT_SECRET,
};
