// ============================================
// ПОДКЛЮЧЕНИЕ МОДУЛЕЙ
// ============================================

const express = require("express");
const cors = require("cors");
const bodyParser = require("body-parser");
const path = require("path");
require("dotenv").config();

// Импортируем маршруты
const companiesRoutes = require("./routes/companies");
const materialsRoutes = require("./routes/materials");
const contactsRoutes = require("./routes/contacts");
const searchRoutes = require("./routes/search");
const authRoutes = require("./routes/auth");

// Создаем приложение Express
const app = express();
const PORT = process.env.PORT || 3000;

// ============================================
// НАСТРОЙКА MIDDLEWARE
// ============================================

// CORS - разрешаем запросы с фронтенда
app.use(
  cors({
    origin: [
      "http://localhost:5500",
      "http://127.0.0.1:5500",
      "http://localhost:8080",
      "http://localhost:3000",
    ],
    credentials: true,
  }),
);

// Парсинг JSON
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Статические файлы (для отдачи фронтенда)
app.use(express.static(path.join(__dirname, "../frontend")));

// ============================================
// ПОДКЛЮЧЕНИЕ К БАЗЕ ДАННЫХ (PostgreSQL)
// ============================================

const { Pool } = require("pg");

// Создаем пул соединений с PostgreSQL
const pool = new Pool({
  host: process.env.DB_HOST || "localhost",
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || "supplier_db",
  user: process.env.DB_USER || "supplier_user",
  password: process.env.DB_PASSWORD || "supplier_password",
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Проверка подключения к БД
pool.connect((err, client, release) => {
  if (err) {
    console.error("❌ Ошибка подключения к PostgreSQL:", err.stack);
    // Не завершаем процесс, просто логируем ошибку
    console.error(
      "⚠️ Сервер запущен, но БД недоступна. Проверьте настройки PostgreSQL.",
    );
  } else {
    console.log("✅ Подключено к PostgreSQL");
    release();
  }
});

// Делаем pool доступным в маршрутах
app.set("db", pool);

// ============================================
// API МАРШРУТЫ
// ============================================

// Маршруты аутентификации (доступны без авторизации)
app.use("/api/auth", authRoutes);

// Защищенные маршруты (требуют авторизации)
// Обратите внимание: сами маршруты имеют встроенную проверку authenticate
app.use("/api/companies", companiesRoutes);
app.use("/api/materials", materialsRoutes);
app.use("/api/contacts", contactsRoutes);
app.use("/api/search", searchRoutes);

// ============================================
// КОРНЕВОЙ МАРШРУТ
// ============================================

// GET / - отдаем главную страницу фронтенда
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "../frontend/index.html"));
});

// ============================================
// ОБРАБОТКА 404 (не найден)
// ============================================

app.use((req, res) => {
  res.status(404).json({ error: "Маршрут не найден" });
});

// ============================================
// ОБРАБОТКА ОШИБОК
// ============================================

app.use((err, req, res, next) => {
  console.error("❌ Необработанная ошибка:", err);
  res.status(500).json({ error: "Внутренняя ошибка сервера" });
});

// ============================================
// ЗАПУСК СЕРВЕРА
// ============================================

const server = app.listen(PORT, () => {
  console.log(`
    ╔═══════════════════════════════════════════════════════════════════╗
    ║                                                                   ║
    ║   🚀 СЕРВЕР ЗАПУЩЕН!                                             ║
    ║                                                                   ║
    ║   📡 Адрес:            http://localhost:${PORT}                      ║
    ║   📁 Статика:          /frontend                                   ║
    ║   🔗 API:              http://localhost:${PORT}/api                  ║
    ║   🔐 Аутентификация:   http://localhost:${PORT}/api/auth             ║
    ║   🗄️  База данных:     PostgreSQL (${process.env.DB_NAME || "supplier_db"})
    ║                                                                   ║
    ║   📋 Доступные маршруты:                                          ║
    ║      POST   /api/auth/login     - вход в систему                  ║
    ║      POST   /api/auth/register  - регистрация (admin)             ║
    ║      GET    /api/auth/me        - информация о пользователе       ║
    ║      POST   /api/auth/change-password - смена пароля              ║
    ║      POST   /api/auth/logout    - выход                           ║
    ║                                                                   ║
    ║      GET    /api/companies      - список компаний                 ║
    ║      POST   /api/companies      - создать компанию                ║
    ║      GET    /api/companies/:id  - получить компанию               ║
    ║      PUT    /api/companies/:id  - обновить компанию               ║
    ║      DELETE /api/companies/:id  - удалить компанию                ║
    ║                                                                   ║
    ║      GET    /api/materials      - список материалов               ║
    ║      POST   /api/materials      - создать материал                ║
    ║      PUT    /api/materials/:id  - обновить материал               ║
    ║      DELETE /api/materials/:id  - удалить материал                ║
    ║                                                                   ║
    ║      GET    /api/contacts       - список контактов                ║
    ║      POST   /api/contacts       - создать контакт                 ║
    ║      PUT    /api/contacts/:id   - обновить контакт                ║
    ║      DELETE /api/contacts/:id   - удалить контакт                 ║
    ║                                                                   ║
    ║      POST   /api/search         - поиск поставщиков               ║
    ║      GET    /api/search/suggest - подсказки для поиска            ║
    ║                                                                   ║
    ╚═══════════════════════════════════════════════════════════════════╝
    `);
});

// ============================================
// ОБРАБОТКА ЗАВЕРШЕНИЯ ПРИЛОЖЕНИЯ
// ============================================

// Обработка Ctrl+C
process.on("SIGINT", () => {
  console.log("\n👋 Получен сигнал SIGINT. Завершение работы...");
  pool.end(() => {
    console.log("✅ Соединения с БД закрыты");
    server.close(() => {
      console.log("✅ HTTP сервер остановлен");
      process.exit(0);
    });
  });
});

// Обработка SIGTERM
process.on("SIGTERM", () => {
  console.log("\n👋 Получен сигнал SIGTERM. Завершение работы...");
  pool.end(() => {
    console.log("✅ Соединения с БД закрыты");
    server.close(() => {
      console.log("✅ HTTP сервер остановлен");
      process.exit(0);
    });
  });
});

// Обработка необработанных исключений
process.on("uncaughtException", (err) => {
  console.error("❌ Необработанное исключение:", err);
  // Пытаемся gracefully завершить работу
  pool.end(() => {
    server.close(() => {
      process.exit(1);
    });
  });
});

// Обработка необработанных отклонений промисов
process.on("unhandledRejection", (reason, promise) => {
  console.error("❌ Необработанное отклонение промиса:", reason);
});

module.exports = { app, pool };
