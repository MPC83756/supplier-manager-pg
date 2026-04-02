// ============================================
// КОНФИГУРАЦИЯ
// ============================================

const API_BASE_URL = "http://localhost:3000/api";

// ============================================
// ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ
// ============================================

let allMaterialsFlat = [];
let selectedMaterialsList = [];
let expandedNodes = new Set();
let materialsExpandedNodes = new Set(); // Храним развернутые узлы для вкладки Материалы

// ============================================
// ПЕРЕМЕННЫЕ ДЛЯ ФОРМЫ КОНТАКТА
// ============================================

let contactCompaniesList = [];

// ============================================
// АУТЕНТИФИКАЦИЯ
// ============================================

let currentUser = null;
let authToken = localStorage.getItem("authToken");

/**
 * Проверка, авторизован ли пользователь
 */
function isAuthenticated() {
  return !!authToken;
}

/**
 * Получение токена для запросов
 */
function getAuthHeaders() {
  return authToken ? { Authorization: `Bearer ${authToken}` } : {};
}

/**
 * Обновление API запросов с добавлением токена
 */
async function apiRequest(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;
  const headers = {
    "Content-Type": "application/json",
    ...getAuthHeaders(),
  };

  try {
    const response = await fetch(url, { ...options, headers });

    if (response.status === 401) {
      logout();
      showAuthModal();
      throw new Error("Сессия истекла. Пожалуйста, войдите снова.");
    }

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || "Ошибка сервера");
    }

    return await response.json();
  } catch (err) {
    console.error(`API Error (${endpoint}):`, err);
    throw err;
  }
}

/**
 * Вход в систему
 */
async function login(username, password) {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Ошибка входа");
  }

  const data = await response.json();
  authToken = data.token;
  currentUser = data.user;
  localStorage.setItem("authToken", authToken);
  localStorage.setItem("currentUser", JSON.stringify(currentUser));

  return data;
}

/**
 * Регистрация нового пользователя
 */
async function register(username, password, fullName, email) {
  const response = await fetch(`${API_BASE_URL}/auth/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeaders(),
    },
    body: JSON.stringify({ username, password, full_name: fullName, email }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Ошибка регистрации");
  }

  return await response.json();
}

/**
 * Получение информации о текущем пользователе
 */
async function getCurrentUser() {
  if (!authToken) return null;

  try {
    const response = await fetch(`${API_BASE_URL}/auth/me`, {
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      throw new Error("Ошибка получения пользователя");
    }

    return await response.json();
  } catch (err) {
    console.error("Ошибка получения пользователя:", err);
    return null;
  }
}

/**
 * Выход из системы
 */
function logout() {
  authToken = null;
  currentUser = null;
  localStorage.removeItem("authToken");
  localStorage.removeItem("currentUser");
  updateUIBasedOnAuth();
}

/**
 * Показать модальное окно авторизации
 */
function showAuthModal() {
  const modal = document.getElementById("authModal");
  if (modal) modal.style.display = "block";
}

/**
 * Закрыть модальное окно авторизации
 */
function closeAuthModal() {
  const modal = document.getElementById("authModal");
  if (modal) modal.style.display = "none";
}

/**
 * Обновление интерфейса в зависимости от авторизации
 */
function updateUIBasedOnAuth() {
  const userInfo = document.getElementById("userInfo");
  const tabs = document.querySelector(".tabs");
  const addCompanyBtn = document.getElementById("addCompanyBtn");
  const addMaterialBtn = document.getElementById("addMaterialBtn");
  const addCategoryBtn = document.getElementById("addCategoryBtn");
  const addContactBtn = document.getElementById("addContactBtn");

  if (isAuthenticated() && currentUser) {
    if (userInfo) {
      userInfo.style.display = "flex";
      const userNameSpan = document.getElementById("userName");
      if (userNameSpan) {
        userNameSpan.textContent =
          currentUser.full_name || currentUser.username;
      }
    }
    if (tabs) tabs.style.display = "flex";
    if (addCompanyBtn) addCompanyBtn.style.display = "block";
    if (addMaterialBtn) addMaterialBtn.style.display = "block";
    if (addCategoryBtn) addCategoryBtn.style.display = "block";
    if (addContactBtn) addContactBtn.style.display = "block";
  } else {
    if (userInfo) userInfo.style.display = "none";
    if (tabs) tabs.style.display = "none";
    if (addCompanyBtn) addCompanyBtn.style.display = "none";
    if (addMaterialBtn) addMaterialBtn.style.display = "none";
    if (addCategoryBtn) addCategoryBtn.style.display = "none";
    if (addContactBtn) addContactBtn.style.display = "none";
  }
}

// ============================================
// API ФУНКЦИИ
// ============================================

async function getCompanies() {
  return apiRequest("/companies");
}

async function getCompany(id) {
  return apiRequest(`/companies/${id}`);
}

async function createCompany(data) {
  return apiRequest("/companies", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

async function updateCompany(id, data) {
  return apiRequest(`/companies/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

async function deleteCompany(id) {
  return apiRequest(`/companies/${id}`, {
    method: "DELETE",
  });
}

async function getMaterials() {
  return apiRequest("/materials");
}

async function createMaterial(data) {
  return apiRequest("/materials", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

async function getMaterial(id) {
  return apiRequest(`/materials/${id}`);
}

async function updateMaterial(id, data) {
  return apiRequest(`/materials/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

async function deleteMaterial(id) {
  return apiRequest(`/materials/${id}`, {
    method: "DELETE",
  });
}

async function getContacts() {
  return apiRequest("/contacts");
}

async function getContact(id) {
  return apiRequest(`/contacts/${id}`);
}

async function createContact(data) {
  return apiRequest("/contacts", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

async function updateContact(id, data) {
  return apiRequest(`/contacts/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

async function deleteContact(id) {
  return apiRequest(`/contacts/${id}`, {
    method: "DELETE",
  });
}

async function searchSuppliersAPI(searchData) {
  return apiRequest("/search", {
    method: "POST",
    body: JSON.stringify(searchData),
  });
}

async function searchSuggestionsAPI(query) {
  return apiRequest(`/search/suggest?q=${encodeURIComponent(query)}`);
}

// ============================================
// ФУНКЦИИ ОТОБРАЖЕНИЯ (РЕНДЕРИНГ)
// ============================================

async function renderCompanies() {
  try {
    const companies = await getCompanies();
    const searchTerm =
      document.getElementById("searchCompanies")?.value.toLowerCase() || "";

    const filtered = companies.filter(
      (c) =>
        c.name.toLowerCase().includes(searchTerm) ||
        (c.region && c.region.toLowerCase().includes(searchTerm)),
    );

    const container = document.getElementById("companiesList");

    if (filtered.length === 0) {
      container.innerHTML =
        '<div class="card"><p>📭 Нет компаний. Добавьте первую компанию!</p></div>';
      return;
    }

    container.innerHTML = filtered
      .map(
        (company) => `
            <div class="card">
                <h3 class="company-name-clickable" onclick="showCompanyCard(${company.id})">
                    🏢 ${escapeHtml(company.name)}
                </h3>
                ${company.rating ? `<span class="badge">⭐ ${company.rating}</span>` : ""}
                <p>📍 ${company.region || "Не указан"}</p>
                <p>📧 ${company.email || "Email не указан"}</p>
                <p>📞 ${company.phone || "Телефон не указан"}</p>
                ${company.notes ? `<p>📝 ${escapeHtml(company.notes)}</p>` : ""}
                <div class="card-actions">
                    <button class="btn btn-edit" onclick="editCompany(${company.id})">✏️ Редактировать</button>
                    <button class="btn btn-danger" onclick="deleteCompanyHandler(${company.id})">🗑️ Удалить</button>
                </div>
            </div>
        `,
      )
      .join("");
  } catch (err) {
    console.error("Ошибка при загрузке компаний:", err);
    document.getElementById("companiesList").innerHTML =
      '<div class="card"><p>❌ Ошибка загрузки данных. Убедитесь, что сервер запущен.</p></div>';
  }
}

// ============================================
// ОТОБРАЖЕНИЕ МАТЕРИАЛОВ НА ВКЛАДКЕ (СО СТРЕЛКАМИ)
// ============================================

async function renderMaterials() {
  try {
    const materials = await getMaterials();

    const container = document.getElementById("materialsList");

    if (materials.length === 0) {
      container.innerHTML =
        '<div class="card"><p>📭 Нет материалов. Добавьте первый материал!</p></div>';
      return;
    }

    // Строим дерево
    const map = new Map();
    const roots = [];

    materials.forEach((m) => {
      map.set(m.id, { ...m, children: [] });
    });

    materials.forEach((m) => {
      const node = map.get(m.id);
      if (m.parent_id && map.has(m.parent_id)) {
        map.get(m.parent_id).children.push(node);
      } else {
        roots.push(node);
      }
    });

    const sortChildren = (node) => {
      if (node.children && node.children.length) {
        node.children.sort((a, b) => a.name.localeCompare(b.name));
        node.children.forEach(sortChildren);
      }
    };
    roots.forEach(sortChildren);

    function renderMaterialsTree(nodes, level = 0) {
      if (!nodes || nodes.length === 0) return "";

      return nodes
        .map((node) => {
          const hasChildren = node.children && node.children.length > 0;
          const isExpanded = materialsExpandedNodes.has(node.id);

          return `
                    <div class="material-tree-node-main" data-id="${node.id}" data-level="${level}">
                        <div class="material-tree-item-main" style="padding-left: ${level * 20}px">
                            <div class="material-tree-left-main">
                                ${
                                  hasChildren
                                    ? `
                                    <button type="button" class="toggle-children-btn-main" 
                                            data-id="${node.id}"
                                            onclick="toggleMaterialsTreeNode(${node.id})">
                                        ${isExpanded ? "▼" : "▶"}
                                    </button>
                                `
                                    : '<span class="toggle-placeholder-main"></span>'
                                }
                                
                                <span class="material-tree-name-main">📁 ${escapeHtml(node.name)}</span>
                            </div>
                            <div class="material-tree-actions-main">
                                <button class="btn btn-edit" onclick="showAddSubMaterialForm(${node.id}, '${escapeHtml(node.name)}')" title="Добавить подкатегорию">➕</button>
                                <button class="btn btn-edit" onclick="editMaterial(${node.id})">✏️</button>
                                <button class="btn btn-danger" onclick="deleteMaterialHandler(${node.id})">🗑️</button>
                            </div>
                        </div>
                        ${
                          hasChildren
                            ? `
                            <div class="material-children-main" data-parent="${node.id}" style="display: ${isExpanded ? "block" : "none"}">
                                ${renderMaterialsTree(node.children, level + 1)}
                            </div>
                        `
                            : ""
                        }
                    </div>
                `;
        })
        .join("");
    }

    container.innerHTML = `
            <div class="materials-tree-controls">
                <div class="materials-tree-search">
                    <input type="text" id="materialsSearch" placeholder="🔍 Поиск материалов..." class="search-input">
                </div>
                <div class="search-actions">
                    <button type="button" class="btn-expand-all-materials" onclick="expandAllMaterials()">📂 Развернуть всё</button>
                    <button type="button" class="btn-collapse-all-materials" onclick="collapseAllMaterials()">📁 Свернуть всё</button>
                </div>
            </div>
            <div class="materials-tree-scroll-main">
                ${renderMaterialsTree(roots, 0)}
            </div>
        `;

    setupMaterialsSearch();
  } catch (err) {
    console.error("Ошибка при загрузке материалов:", err);
    document.getElementById("materialsList").innerHTML =
      '<div class="card"><p>❌ Ошибка загрузки данных. Убедитесь, что сервер запущен.</p></div>';
  }
}

// ============================================
// ФУНКЦИИ ДЛЯ РАБОТЫ СО СТРЕЛКАМИ НА ВКЛАДКЕ МАТЕРИАЛОВ
// ============================================

window.toggleMaterialsTreeNode = function (nodeId) {
  if (materialsExpandedNodes.has(nodeId)) {
    materialsExpandedNodes.delete(nodeId);
  } else {
    materialsExpandedNodes.add(nodeId);
  }
  renderMaterials();
};

window.expandAllMaterials = function () {
  fetch("/api/materials")
    .then((r) => r.json())
    .then((materials) => {
      materials.forEach((m) => materialsExpandedNodes.add(m.id));
      renderMaterials();
    });
};

window.collapseAllMaterials = function () {
  materialsExpandedNodes.clear();
  renderMaterials();
};

function setupMaterialsSearch() {
  const searchInput = document.getElementById("materialsSearch");
  if (searchInput) {
    const filterFunction = () => {
      const term = searchInput.value.toLowerCase();
      const nodes = document.querySelectorAll(".material-tree-node-main");

      if (term === "") {
        nodes.forEach((node) => (node.style.display = ""));
        return;
      }

      nodes.forEach((node) => (node.style.display = "none"));

      nodes.forEach((node) => {
        const nameSpan = node.querySelector(".material-tree-name-main");
        const name = nameSpan ? nameSpan.textContent.toLowerCase() : "";
        if (name.includes(term)) {
          node.style.display = "";
          let parent = node.parentElement?.closest(".material-tree-node-main");
          while (parent) {
            parent.style.display = "";
            parent = parent.parentElement?.closest(".material-tree-node-main");
          }
        }
      });
    };

    searchInput.removeEventListener("input", filterFunction);
    searchInput.addEventListener("input", filterFunction);
  }
}

// ============================================
// ОТОБРАЖЕНИЕ КОНТАКТОВ
// ============================================

async function renderContacts() {
  try {
    const contacts = await getContacts();
    const searchTerm =
      document.getElementById("searchContacts")?.value.toLowerCase() || "";

    const filtered = contacts.filter(
      (c) =>
        `${c.last_name} ${c.first_name}`.toLowerCase().includes(searchTerm) ||
        (c.position && c.position.toLowerCase().includes(searchTerm)),
    );

    const container = document.getElementById("contactsList");

    if (filtered.length === 0) {
      container.innerHTML =
        '<div class="card"><p>📭 Нет контактов. Добавьте первый контакт!</p></div>';
      return;
    }

    container.innerHTML = filtered
      .map((contact) => {
        const companies = contact.companies || [];
        return `
                <div class="card">
                    <h3>👤 ${escapeHtml(contact.last_name)} ${escapeHtml(contact.first_name)}</h3>
                    <p>💼 ${contact.position || "Должность не указана"}</p>
                    <div class="contact-companies-list-card">
                        <strong>🏢 Компании:</strong><br>
                        ${
                          companies
                            .map(
                              (comp) => `
                            <span class="company-badge">
                                ${escapeHtml(comp.name)}
                                ${comp.role ? ` (${escapeHtml(comp.role)})` : ""}
                                ${comp.is_primary ? " ★" : ""}
                            </span>
                        `,
                            )
                            .join("") || "—"
                        }
                    </div>
                    <p>📞 ${contact.phone || "Телефон не указан"}</p>
                    <p>📧 ${contact.email || "Email не указан"}</p>
                    <div class="card-actions">
                        <button class="btn btn-edit" onclick="editContact(${contact.id})">✏️ Редактировать</button>
                        <button class="btn btn-danger" onclick="deleteContactHandler(${contact.id})">🗑️ Удалить</button>
                    </div>
                </div>
            `;
      })
      .join("");
  } catch (err) {
    console.error("Ошибка при загрузке контактов:", err);
    document.getElementById("contactsList").innerHTML =
      '<div class="card"><p>❌ Ошибка загрузки данных. Убедитесь, что сервер запущен.</p></div>';
  }
}

// ============================================
// ПОИСК С ПОДСКАЗКАМИ
// ============================================

let searchSuggestions = [];
let currentSuggestionIndex = -1;

async function doSearch() {
  const materialsInput = document.getElementById("searchMaterials").value;
  const region = document.getElementById("searchRegion").value;
  const supplyType = document.getElementById("supplierType").value;

  if (!materialsInput.trim()) {
    alert("Введите материалы для поиска");
    return;
  }

  const searchMaterials = materialsInput
    .split(",")
    .map((m) => m.trim().toLowerCase())
    .filter((m) => m);

  try {
    const results = await searchSuppliersAPI({
      materials: searchMaterials,
      region: region || null,
      supply_type: supplyType || null,
    });

    const container = document.getElementById("searchResults");

    if (results.length === 0) {
      container.innerHTML = `
                <div class="card">
                    <p>🔍 Ничего не найдено. Попробуйте:</p>
                    <ul>
                        <li>Использовать ключевые слова (например: "вентфасад", "минвата")</li>
                        <li>Проверить регион поиска</li>
                        <li>Расширить список материалов</li>
                    </ul>
                </div>`;
      return;
    }

    container.innerHTML = results
      .map(
        (company) => `
            <div class="result-item">
                <div class="result-header">
                    <span class="result-name clickable-company" onclick="showCompanyCard(${company.id})">
                        🏢 ${escapeHtml(company.name)}
                    </span>
                    <span class="result-badge ${company.is_producer ? "badge-producer" : "badge-distributor"}">
                        ${company.is_producer ? "🏭 Производитель" : "📦 Поставщик"}
                    </span>
                </div>
                <div class="result-materials">
                    <strong>Найдено по материалам:</strong><br>
                    ${company.matched_materials ? company.matched_materials.map((m) => `<span class="material-tag">${escapeHtml(m)}</span>`).join("") : ""}
                </div>
                <p>📍 ${company.region || "Регион не указан"}</p>
                <p>⭐ Рейтинг: ${company.rating || "Нет"} | Релевантность: ${company.relevance_score}</p>
                <div class="result-actions">
                    <button class="btn btn-edit" onclick="showCompanyCard(${company.id})">📋 Открыть карточку компании</button>
                </div>
                ${
                  company.contacts && company.contacts.length > 0
                    ? `
                    <div class="result-contacts">
                        <strong>Контакты:</strong><br>
                        ${company.contacts
                          .map(
                            (cont) => `
                            ${cont.last_name} ${cont.first_name} — ${cont.position}<br>
                            📞 ${cont.phone || "—"} | 📧 ${cont.email || "—"}
                        `,
                          )
                          .join("<br>")}
                    </div>
                `
                    : ""
                }
            </div>
        `,
      )
      .join("");
  } catch (err) {
    console.error("Ошибка при поиске:", err);
    document.getElementById("searchResults").innerHTML =
      '<div class="card"><p>❌ Ошибка поиска. Убедитесь, что сервер запущен.</p></div>';
  }
}

// ============================================
// КАРТОЧКА КОМПАНИИ
// ============================================

async function showCompanyCard(companyId) {
  try {
    const company = await getCompany(companyId);

    const producers =
      company.materials?.filter((m) => m.supply_type === "producer") || [];
    const distributors =
      company.materials?.filter((m) => m.supply_type === "distributor") || [];
    const dealers =
      company.materials?.filter((m) => m.supply_type === "dealer") || [];

    const primaryContacts = company.contacts?.filter((c) => c.is_primary) || [];
    const otherContacts = company.contacts?.filter((c) => !c.is_primary) || [];

    showModal(`
            <div class="company-card-container">
                <div class="company-card-header">
                    <div class="company-card-title">
                        <h2>🏢 ${escapeHtml(company.name)}</h2>
                        <div class="company-card-rating">
                            ${renderStars(company.rating)}
                            <span class="rating-value">${company.rating || "Нет рейтинга"}</span>
                        </div>
                    </div>
                    <div class="company-card-actions">
                        <button class="btn btn-edit" onclick="editCompanyFromCard(${company.id})">✏️ Редактировать</button>
                        <button class="btn btn-danger" onclick="deleteCompanyFromCard(${company.id})">🗑️ Удалить</button>
                    </div>
                </div>
                
                <div class="company-card-section">
                    <h3>📋 Основная информация</h3>
                    <div class="company-info-grid">
                        <div class="info-item">
                            <span class="info-label">ИНН:</span>
                            <span class="info-value">${company.inn || "—"}</span>
                        </div>
                        <div class="info-item">
                            <span class="info-label">Регион:</span>
                            <span class="info-value">${company.region || "—"}</span>
                        </div>
                        <div class="info-item">
                            <span class="info-label">Телефон:</span>
                            <span class="info-value">${company.phone || "—"}</span>
                        </div>
                        <div class="info-item">
                            <span class="info-label">Email:</span>
                            <span class="info-value">${company.email ? `<a href="mailto:${company.email}">${company.email}</a>` : "—"}</span>
                        </div>
                        <div class="info-item">
                            <span class="info-label">Сайт:</span>
                            <span class="info-value">${company.website ? `<a href="${company.website}" target="_blank">${company.website}</a>` : "—"}</span>
                        </div>
                        <div class="info-item full-width">
                            <span class="info-label">Примечания:</span>
                            <span class="info-value">${company.notes || "—"}</span>
                        </div>
                    </div>
                </div>
                
                ${
                  producers.length > 0
                    ? `
                    <div class="company-card-section">
                        <h3>🏭 Производит (собственное производство)</h3>
                        <div class="materials-grid">
                            ${producers
                              .map(
                                (m) => `
                                <div class="material-badge producer-badge">
                                    ${escapeHtml(m.name)}
                                    ${m.is_main ? '<span class="main-badge">Основное</span>' : ""}
                                </div>
                            `,
                              )
                              .join("")}
                        </div>
                    </div>
                `
                    : ""
                }
                
                ${
                  distributors.length > 0
                    ? `
                    <div class="company-card-section">
                        <h3>📦 Поставляет (дистрибуция)</h3>
                        <div class="materials-grid">
                            ${distributors
                              .map(
                                (m) => `
                                <div class="material-badge distributor-badge">
                                    ${escapeHtml(m.name)}
                                    ${m.is_main ? '<span class="main-badge">Основное</span>' : ""}
                                </div>
                            `,
                              )
                              .join("")}
                        </div>
                    </div>
                `
                    : ""
                }
                
                ${
                  dealers.length > 0
                    ? `
                    <div class="company-card-section">
                        <h3>🤝 Дилер</h3>
                        <div class="materials-grid">
                            ${dealers
                              .map(
                                (m) => `
                                <div class="material-badge dealer-badge">
                                    ${escapeHtml(m.name)}
                                </div>
                            `,
                              )
                              .join("")}
                        </div>
                    </div>
                `
                    : ""
                }
                
                <div class="company-card-section">
                    <h3>👥 Контакты</h3>
                    ${
                      primaryContacts.length > 0
                        ? `
                        <div class="contacts-subsection">
                            <h4>⭐ Основные контакты</h4>
                            ${primaryContacts.map((contact) => renderContactCard(contact)).join("")}
                        </div>
                    `
                        : ""
                    }
                    
                    ${
                      otherContacts.length > 0
                        ? `
                        <div class="contacts-subsection">
                            <h4>📞 Другие контакты</h4>
                            ${otherContacts.map((contact) => renderContactCard(contact)).join("")}
                        </div>
                    `
                        : ""
                    }
                    
                    ${company.contacts?.length === 0 ? '<p class="no-data">Нет добавленных контактов</p>' : ""}
                    
                    <div class="add-contact-button">
                        <button class="btn btn-secondary" onclick="addContactToCompany(${company.id}, '${escapeHtml(company.name)}')">
                            ➕ Добавить контакт
                        </button>
                    </div>
                </div>
                
                <div class="company-card-footer">
                    <small>Создано: ${new Date(company.created_at).toLocaleDateString("ru-RU")}</small>
                    ${company.updated_at ? `<small>Обновлено: ${new Date(company.updated_at).toLocaleDateString("ru-RU")}</small>` : ""}
                </div>
            </div>
        `);
  } catch (err) {
    console.error("Ошибка при загрузке карточки компании:", err);
    alert("Ошибка при загрузке информации о компании");
  }
}

function renderStars(rating) {
  if (!rating) return "";
  const fullStars = Math.floor(rating);
  const emptyStars = 5 - fullStars;
  return `<div class="stars">${"⭐".repeat(fullStars)}${"☆".repeat(emptyStars)}</div>`;
}

function renderContactCard(contact) {
  return `
        <div class="contact-card-mini">
            <div class="contact-card-header">
                <strong>${escapeHtml(contact.last_name)} ${escapeHtml(contact.first_name)} ${escapeHtml(contact.middle_name || "")}</strong>
                ${contact.is_primary ? '<span class="primary-badge">Основной</span>' : ""}
            </div>
            <div class="contact-card-details">
                ${contact.position ? `<div class="contact-detail">💼 ${escapeHtml(contact.position)}</div>` : ""}
                ${contact.role_in_company ? `<div class="contact-detail">🏢 ${escapeHtml(contact.role_in_company)}</div>` : ""}
                ${contact.phone ? `<div class="contact-detail">📞 ${escapeHtml(contact.phone)}</div>` : ""}
                ${contact.email ? `<div class="contact-detail">📧 <a href="mailto:${contact.email}">${escapeHtml(contact.email)}</a></div>` : ""}
            </div>
            <div class="contact-card-actions">
                <button class="btn btn-edit-small" onclick="editContactFromCard(${contact.id})">✏️ Редактировать</button>
            </div>
        </div>
    `;
}

function editCompanyFromCard(companyId) {
  closeModal();
  editCompany(companyId);
}

async function deleteCompanyFromCard(companyId) {
  closeModal();
  if (confirm("Удалить компанию? Это действие нельзя отменить.")) {
    try {
      await deleteCompany(companyId);
      renderCompanies();
    } catch (err) {
      alert("Ошибка: " + err.message);
    }
  }
}

async function addContactToCompany(companyId, companyName) {
  closeModal();

  const companies = await getCompanies();

  showModal(`
        <div class="contact-form-container">
            <h2>➕ Добавить контакт para "${escapeHtml(companyName)}"</h2>
            <form id="quickContactForm">
                <div class="form-group">
                    <label>Фамилия *</label>
                    <input type="text" id="contactLastName" required>
                </div>
                <div class="form-group">
                    <label>Имя *</label>
                    <input type="text" id="contactFirstName" required>
                </div>
                <div class="form-group">
                    <label>Отчество</label>
                    <input type="text" id="contactMiddleName">
                </div>
                <div class="form-group">
                    <label>Должность</label>
                    <input type="text" id="contactPosition">
                </div>
                <div class="form-group">
                    <label>Телефон</label>
                    <input type="text" id="contactPhone">
                </div>
                <div class="form-group">
                    <label>Email</label>
                    <input type="email" id="contactEmail">
                </div>
                <div class="form-group">
                    <label>Роль в компании</label>
                    <input type="text" id="contactRole" placeholder="например: Коммерческий директор">
                </div>
                <div class="form-group">
                    <label>
                        <input type="checkbox" id="contactIsPrimary"> Основной контакт
                    </label>
                </div>
                <div class="form-actions">
                    <button type="button" class="btn btn-secondary" onclick="closeModal()">Отмена</button>
                    <button type="submit" class="btn btn-primary">💾 Добавить контакт</button>
                </div>
            </form>
        </div>
    `);

  document.getElementById("quickContactForm").onsubmit = async (e) => {
    e.preventDefault();

    const contact = {
      first_name: document.getElementById("contactFirstName").value,
      last_name: document.getElementById("contactLastName").value,
      middle_name: document.getElementById("contactMiddleName").value,
      position: document.getElementById("contactPosition").value,
      phone: document.getElementById("contactPhone").value,
      email: document.getElementById("contactEmail").value,
      company_id: companyId,
      role_in_company: document.getElementById("contactRole").value,
      is_primary: document.getElementById("contactIsPrimary").checked,
      companies: [
        {
          id: companyId,
          role: document.getElementById("contactRole").value,
          is_primary: document.getElementById("contactIsPrimary").checked,
        },
      ],
    };

    try {
      await createContact(contact);
      closeModal();
      renderContacts();
      showCompanyCard(companyId);
    } catch (err) {
      alert("Ошибка: " + err.message);
    }
  };
}

async function editContactFromCard(contactId) {
  closeModal();
  await editContact(contactId);
}

// ============================================
// ФУНКЦИИ ДЛЯ РАБОТЫ С ДЕРЕВОМ МАТЕРИАЛОВ (ФОРМА)
// ============================================

function buildMaterialTreeForForm(materials) {
  const map = new Map();
  const roots = [];

  materials.forEach((m) => {
    map.set(m.id, { ...m, children: [], level: 0 });
  });

  materials.forEach((m) => {
    const node = map.get(m.id);
    if (m.parent_id && map.has(m.parent_id)) {
      const parent = map.get(m.parent_id);
      parent.children.push(node);
      node.level = parent.level + 1;
    } else {
      roots.push(node);
    }
  });

  const sortChildren = (node) => {
    if (node.children && node.children.length) {
      node.children.sort((a, b) => a.name.localeCompare(b.name));
      node.children.forEach(sortChildren);
    }
  };
  roots.forEach(sortChildren);

  return roots;
}

function renderMaterialTreeWithCheckboxes(nodes, level = 0, selectedIds = []) {
  if (!nodes || nodes.length === 0) return "";

  return nodes
    .map((node) => {
      const hasChildren = node.children && node.children.length > 0;
      const isExpanded = expandedNodes.has(node.id);
      const isChecked = selectedIds.includes(node.id);

      let isIndeterminate = false;
      if (hasChildren && !isChecked) {
        const checkChildren = (children) => {
          for (const child of children) {
            if (selectedIds.includes(child.id)) return true;
            if (
              child.children &&
              child.children.length &&
              checkChildren(child.children)
            )
              return true;
          }
          return false;
        };
        if (checkChildren(node.children)) {
          isIndeterminate = true;
        }
      }

      return `
            <div class="material-tree-node" data-id="${node.id}" data-level="${level}">
                <div class="material-tree-item" style="padding-left: ${level * 20}px">
                    <div class="material-tree-left">
                        ${
                          hasChildren
                            ? `
                            <button type="button" class="toggle-children-btn" 
                                    data-id="${node.id}"
                                    onclick="window.toggleTreeNode(${node.id})">
                                ${isExpanded ? "▼" : "▶"}
                            </button>
                        `
                            : '<span class="toggle-placeholder"></span>'
                        }
                        
                        <label class="material-checkbox-label">
                            <input type="checkbox" 
                                   class="material-checkbox" 
                                   data-id="${node.id}"
                                   data-name="${escapeHtml(node.name)}"
                                   ${isChecked ? "checked" : ""}
                                   ${isIndeterminate ? 'data-indeterminate="true"' : ""}
                                   onchange="window.toggleMaterialSelection(${node.id}, this.checked)">
                            <span class="material-tree-name">📁 ${escapeHtml(node.name)}</span>
                        </label>
                    </div>
                </div>
                ${
                  hasChildren
                    ? `
                    <div class="material-children" data-parent="${node.id}" style="display: ${isExpanded ? "block" : "none"}">
                        ${renderMaterialTreeWithCheckboxes(node.children, level + 1, selectedIds)}
                    </div>
                `
                    : ""
                }
            </div>
        `;
    })
    .join("");
}

function getAllDescendantIds(node, allMaterials) {
  let ids = [];
  const children = allMaterials.filter((m) => m.parent_id === node.id);
  children.forEach((child) => {
    ids.push(child.id);
    ids = ids.concat(getAllDescendantIds(child, allMaterials));
  });
  return ids;
}

window.toggleTreeNode = function (nodeId) {
  if (expandedNodes.has(nodeId)) {
    expandedNodes.delete(nodeId);
  } else {
    expandedNodes.add(nodeId);
  }
  rebuildMaterialTree(selectedMaterialsList.map((m) => m.id));
};

window.toggleMaterialSelection = function (materialId, isChecked) {
  const material = allMaterialsFlat.find((m) => m.id === materialId);
  if (!material) return;

  if (isChecked) {
    if (!selectedMaterialsList.some((m) => m.id === materialId)) {
      selectedMaterialsList.push({
        id: materialId,
        name: material.name,
        supply_type: "distributor",
        is_main: false,
      });
    }

    const descendantIds = getAllDescendantIds(material, allMaterialsFlat);
    descendantIds.forEach((childId) => {
      if (!selectedMaterialsList.some((m) => m.id === childId)) {
        const childMaterial = allMaterialsFlat.find((m) => m.id === childId);
        if (childMaterial) {
          selectedMaterialsList.push({
            id: childId,
            name: childMaterial.name,
            supply_type: "distributor",
            is_main: false,
          });
        }
      }
    });
  } else {
    selectedMaterialsList = selectedMaterialsList.filter(
      (m) => m.id !== materialId,
    );

    const descendantIds = getAllDescendantIds(material, allMaterialsFlat);
    descendantIds.forEach((childId) => {
      selectedMaterialsList = selectedMaterialsList.filter(
        (m) => m.id !== childId,
      );
    });
  }

  renderSelectedMaterialsTags();
  rebuildMaterialTree(selectedMaterialsList.map((m) => m.id));
};

window.updateMaterialSupplyType = function (materialId, supplyType) {
  const material = selectedMaterialsList.find((m) => m.id === materialId);
  if (material) {
    material.supply_type = supplyType;
  }
  renderSelectedMaterialsTags();
};

window.removeMaterialFromSelection = function (materialId) {
  selectedMaterialsList = selectedMaterialsList.filter(
    (m) => m.id !== materialId,
  );
  renderSelectedMaterialsTags();
  rebuildMaterialTree(selectedMaterialsList.map((m) => m.id));
};

window.expandAll = function () {
  allMaterialsFlat.forEach((m) => expandedNodes.add(m.id));
  rebuildMaterialTree(selectedMaterialsList.map((m) => m.id));
};

window.collapseAll = function () {
  expandedNodes.clear();
  rebuildMaterialTree(selectedMaterialsList.map((m) => m.id));
};

async function rebuildMaterialTree(selectedIds = []) {
  try {
    const materials = await getMaterials();
    allMaterialsFlat = materials;

    if (expandedNodes.size === 0) {
      const roots = materials.filter((m) => !m.parent_id);
      roots.forEach((root) => expandedNodes.add(root.id));
    }

    const tree = buildMaterialTreeForForm(materials);

    const container = document.getElementById("materialTreeContainer");
    if (container) {
      container.innerHTML = `
                <div class="material-tree-search">
                    <input type="text" id="materialSearch" placeholder="🔍 Поиск материалов..." class="search-input">
                    <div class="search-actions">
                        <button type="button" class="btn-expand-all" onclick="window.expandAll()">📂 Развернуть всё</button>
                        <button type="button" class="btn-collapse-all" onclick="window.collapseAll()">📁 Свернуть всё</button>
                    </div>
                </div>
                <div class="material-tree-scroll">
                    ${renderMaterialTreeWithCheckboxes(tree, 0, selectedIds)}
                </div>
            `;

      document
        .querySelectorAll('.material-checkbox[data-indeterminate="true"]')
        .forEach((cb) => {
          cb.indeterminate = true;
          cb.removeAttribute("data-indeterminate");
        });

      setupMaterialSearch();
    }
  } catch (err) {
    console.error("Ошибка при построении дерева:", err);
  }
}

function setupMaterialSearch() {
  const searchInput = document.getElementById("materialSearch");
  if (searchInput) {
    const filterFunction = () => {
      const term = searchInput.value.toLowerCase();
      const nodes = document.querySelectorAll(".material-tree-node");

      if (term === "") {
        nodes.forEach((node) => (node.style.display = ""));
        return;
      }

      nodes.forEach((node) => (node.style.display = "none"));

      nodes.forEach((node) => {
        const nameSpan = node.querySelector(".material-tree-name");
        const name = nameSpan ? nameSpan.textContent.toLowerCase() : "";
        if (name.includes(term)) {
          node.style.display = "";
          let parent = node.parentElement?.closest(".material-tree-node");
          while (parent) {
            parent.style.display = "";
            parent = parent.parentElement?.closest(".material-tree-node");
          }
        }
      });
    };

    searchInput.removeEventListener("input", filterFunction);
    searchInput.addEventListener("input", filterFunction);
  }
}

async function loadMaterialTreeIntoForm(selectedIds = []) {
  try {
    await rebuildMaterialTree(selectedIds);
  } catch (err) {
    console.error("Ошибка загрузки материалов:", err);
    const container = document.getElementById("materialTreeContainer");
    if (container) {
      container.innerHTML =
        '<div class="error">Ошибка загрузки материалов</div>';
    }
  }
}

function renderSelectedMaterialsTags() {
  const container = document.getElementById("selectedMaterialsTags");
  if (!container) return;

  if (selectedMaterialsList.length === 0) {
    container.innerHTML =
      '<span class="empty-tags">Материалы не выбраны</span>';
    return;
  }

  const sorted = [...selectedMaterialsList].sort((a, b) =>
    a.name.localeCompare(b.name),
  );

  container.innerHTML = sorted
    .map(
      (m) => `
        <div class="material-tag">
            <span>${escapeHtml(m.name)}</span>
            <select class="tag-supply-type" data-id="${m.id}" onchange="window.updateMaterialSupplyType(${m.id}, this.value)">
                <option value="distributor" ${m.supply_type === "distributor" ? "selected" : ""}>📦 Поставщик</option>
                <option value="producer" ${m.supply_type === "producer" ? "selected" : ""}>🏭 Производитель</option>
            </select>
            <button type="button" class="tag-remove" onclick="window.removeMaterialFromSelection(${m.id})">✕</button>
        </div>
    `,
    )
    .join("");
}

// ============================================
// ФОРМЫ ДОБАВЛЕНИЯ И РЕДАКТИРОВАНИЯ
// ============================================

async function showAddCompanyForm() {
  selectedMaterialsList = [];
  expandedNodes.clear();

  showModal(`
        <div class="company-form-container">
            <h2>➕ Добавить компанию</h2>
            <form id="companyForm">
                <div class="form-two-columns">
                    <div class="form-column">
                        <h3>Основная информация</h3>
                        
                        <div class="form-group">
                            <label>Название компании *</label>
                            <input type="text" id="companyName" required placeholder="ООО 'Альфа-Фасад'">
                        </div>
                        
                        <div class="form-group">
                            <label>ИНН</label>
                            <input type="text" id="companyInn" placeholder="1234567890">
                        </div>
                        
                        <div class="form-group">
                            <label>Регион</label>
                            <input type="text" id="companyRegion" placeholder="Москва">
                        </div>
                        
                        <div class="form-group">
                            <label>Телефон</label>
                            <input type="text" id="companyPhone" placeholder="+7 (495) 123-45-67">
                        </div>
                        
                        <div class="form-group">
                            <label>Email</label>
                            <input type="email" id="companyEmail" placeholder="info@example.ru">
                        </div>
                        
                        <div class="form-group">
                            <label>Рейтинг (1-5)</label>
                            <input type="number" id="companyRating" min="1" max="5" step="1" value="3">
                        </div>
                        
                        <div class="form-group">
                            <label>Примечания</label>
                            <textarea id="companyNotes" rows="3" placeholder="Дополнительная информация..."></textarea>
                        </div>
                    </div>
                    
                    <div class="form-column">
                        <h3>Материалы</h3>
                        <div class="materials-selection">
                            <div id="materialTreeContainer" class="material-tree-container">
                                <div class="loading">Загрузка материалов...</div>
                            </div>
                        </div>
                        
                        <div class="selected-materials-section">
                            <h4>Выбранные материалы (<span id="selectedCount">0</span>)</h4>
                            <div id="selectedMaterialsTags" class="selected-materials-tags"></div>
                        </div>
                    </div>
                </div>
                
                <div class="form-actions">
                    <button type="button" class="btn btn-secondary" onclick="closeModal()">Отмена</button>
                    <button type="submit" class="btn btn-primary">💾 Сохранить компанию</button>
                </div>
            </form>
        </div>
    `);

  await loadMaterialTreeIntoForm([]);
  renderSelectedMaterialsTags();

  document.getElementById("companyForm").onsubmit = async (e) => {
    e.preventDefault();

    const company = {
      name: document.getElementById("companyName").value,
      inn: document.getElementById("companyInn").value,
      region: document.getElementById("companyRegion").value,
      phone: document.getElementById("companyPhone").value,
      email: document.getElementById("companyEmail").value,
      rating: parseInt(document.getElementById("companyRating").value) || 0,
      notes: document.getElementById("companyNotes").value,
      materials: selectedMaterialsList.map((m) => ({
        id: m.id,
        supply_type: m.supply_type,
        is_main: m.is_main || false,
      })),
      contacts: [],
    };

    try {
      await createCompany(company);
      closeModal();
      renderCompanies();
    } catch (err) {
      alert("Ошибка: " + err.message);
    }
  };
}

async function editCompany(id) {
  try {
    const company = await getCompany(id);

    selectedMaterialsList = (company.materials || []).map((m) => ({
      id: m.id,
      name: m.name,
      supply_type: m.supply_type,
      is_main: m.is_main || false,
    }));
    expandedNodes.clear();

    showModal(`
            <div class="company-form-container">
                <h2>✏️ Редактировать компанию</h2>
                <form id="editCompanyForm">
                    <div class="form-two-columns">
                        <div class="form-column">
                            <h3>Основная информация</h3>
                            
                            <div class="form-group">
                                <label>Название компании *</label>
                                <input type="text" id="companyName" value="${escapeHtml(company.name)}" required>
                            </div>
                            
                            <div class="form-group">
                                <label>ИНН</label>
                                <input type="text" id="companyInn" value="${company.inn || ""}">
                            </div>
                            
                            <div class="form-group">
                                <label>Регион</label>
                                <input type="text" id="companyRegion" value="${company.region || ""}">
                            </div>
                            
                            <div class="form-group">
                                <label>Телефон</label>
                                <input type="text" id="companyPhone" value="${company.phone || ""}">
                            </div>
                            
                            <div class="form-group">
                                <label>Email</label>
                                <input type="email" id="companyEmail" value="${company.email || ""}">
                            </div>
                            
                            <div class="form-group">
                                <label>Рейтинг (1-5)</label>
                                <input type="number" id="companyRating" min="1" max="5" step="1" value="${company.rating || 3}">
                            </div>
                            
                            <div class="form-group">
                                <label>Примечания</label>
                                <textarea id="companyNotes" rows="3">${escapeHtml(company.notes || "")}</textarea>
                            </div>
                        </div>
                        
                        <div class="form-column">
                            <h3>Материалы</h3>
                            <div class="materials-selection">
                                <div id="materialTreeContainer" class="material-tree-container">
                                    <div class="loading">Загрузка материалов...</div>
                                </div>
                            </div>
                            
                            <div class="selected-materials-section">
                                <h4>Выбранные материалы (<span id="selectedCount">${selectedMaterialsList.length}</span>)</h4>
                                <div id="selectedMaterialsTags" class="selected-materials-tags"></div>
                            </div>
                        </div>
                    </div>
                    
                    <div class="form-actions">
                        <button type="button" class="btn btn-secondary" onclick="closeModal()">Отмена</button>
                        <button type="submit" class="btn btn-primary">💾 Сохранить изменения</button>
                    </div>
                </form>
            </div>
        `);

    await loadMaterialTreeIntoForm(selectedMaterialsList.map((m) => m.id));
    renderSelectedMaterialsTags();

    document.getElementById("editCompanyForm").onsubmit = async (e) => {
      e.preventDefault();

      const updatedCompany = {
        id: id,
        name: document.getElementById("companyName").value,
        inn: document.getElementById("companyInn").value,
        region: document.getElementById("companyRegion").value,
        phone: document.getElementById("companyPhone").value,
        email: document.getElementById("companyEmail").value,
        rating: parseInt(document.getElementById("companyRating").value) || 0,
        notes: document.getElementById("companyNotes").value,
        materials: selectedMaterialsList.map((m) => ({
          id: m.id,
          supply_type: m.supply_type,
          is_main: m.is_main || false,
        })),
        contacts: company.contacts || [],
      };

      try {
        await updateCompany(id, updatedCompany);
        closeModal();
        renderCompanies();
      } catch (err) {
        alert("Ошибка: " + err.message);
      }
    };
  } catch (err) {
    alert("Ошибка при загрузке компании: " + err.message);
  }
}

// ============================================
// ФОРМЫ МАТЕРИАЛОВ
// ============================================

async function showAddMaterialForm(parentId = null) {
  const materials = await getMaterials();
  const rootMaterials = materials.filter((m) => !m.parent_id);

  function renderCategoryOptions(nodes, level = 0) {
    if (!nodes || nodes.length === 0) return "";

    return nodes
      .map((node) => {
        const indent = "　".repeat(level) + (level > 0 ? "└─ " : "");
        return `
                <option value="${node.id}" ${parentId === node.id ? "selected" : ""}>
                    ${indent}${escapeHtml(node.name)}
                </option>
                ${node.children && node.children.length ? renderCategoryOptions(node.children, level + 1) : ""}
            `;
      })
      .join("");
  }

  // Строим дерево для выбора родителя
  const map = new Map();
  const roots = [];
  materials.forEach((m) => {
    map.set(m.id, { ...m, children: [] });
  });
  materials.forEach((m) => {
    const node = map.get(m.id);
    if (m.parent_id && map.has(m.parent_id)) {
      map.get(m.parent_id).children.push(node);
    } else {
      roots.push(node);
    }
  });

  showModal(`
        <div class="material-form-container">
            <h2>➕ Добавить материал</h2>
            <form id="materialForm">
                <div class="form-group">
                    <label>Название материала *</label>
                    <input type="text" id="materialName" required placeholder="Например: Керамический кирпич">
                </div>
                <div class="form-group">
                    <label>Родительская категория</label>
                    <select id="materialParent" class="category-select">
                        <option value="">-- Корневая категория (без родителя) --</option>
                        ${renderCategoryOptions(roots)}
                    </select>
                    <small class="form-hint">Выберите категорию, в которую добавить материал</small>
                </div>
                <div class="form-group">
                    <label>Ключевые слова (через запятую)</label>
                    <input type="text" id="materialKeywords" placeholder="например: вентфасад, навесной фасад">
                    <small class="form-hint">Дополнительные слова для поиска</small>
                </div>
                <div class="form-actions">
                    <button type="button" class="btn btn-secondary" onclick="closeModal()">Отмена</button>
                    <button type="submit" class="btn btn-primary">💾 Сохранить материал</button>
                </div>
            </form>
        </div>
    `);

  document.getElementById("materialForm").onsubmit = async (e) => {
    e.preventDefault();

    const keywords = document
      .getElementById("materialKeywords")
      .value.split(",")
      .map((k) => k.trim())
      .filter((k) => k);

    const material = {
      name: document.getElementById("materialName").value,
      parent_id:
        parseInt(document.getElementById("materialParent").value) || null,
      keywords: keywords,
    };

    try {
      await createMaterial(material);
      closeModal();
      renderMaterials();
    } catch (err) {
      alert("Ошибка: " + err.message);
    }
  };
}

async function showAddSubMaterialForm(parentId, parentName) {
  const materials = await getMaterials();

  const map = new Map();
  const roots = [];
  materials.forEach((m) => {
    map.set(m.id, { ...m, children: [] });
  });
  materials.forEach((m) => {
    const node = map.get(m.id);
    if (m.parent_id && map.has(m.parent_id)) {
      map.get(m.parent_id).children.push(node);
    } else {
      roots.push(node);
    }
  });

  function renderCategoryOptions(nodes, level = 0, excludeId = parentId) {
    if (!nodes || nodes.length === 0) return "";

    return nodes
      .map((node) => {
        if (node.id === excludeId) return "";
        const indent = "　".repeat(level) + (level > 0 ? "└─ " : "");
        return `
                <option value="${node.id}">
                    ${indent}${escapeHtml(node.name)}
                </option>
                ${node.children && node.children.length ? renderCategoryOptions(node.children, level + 1, excludeId) : ""}
            `;
      })
      .join("");
  }

  showModal(`
        <div class="material-form-container">
            <h2>➕ Добавить подкатегорию в "${escapeHtml(parentName)}"</h2>
            <form id="subMaterialForm">
                <div class="form-group">
                    <label>Название подкатегории *</label>
                    <input type="text" id="materialName" required placeholder="Например: ${escapeHtml(parentName)} премиум">
                </div>
                <div class="form-group">
                    <label>Родительская категория</label>
                    <select id="materialParent" class="category-select">
                        <option value="${parentId}" selected>${escapeHtml(parentName)} (текущая)</option>
                        <option value="">-- Корневая категория --</option>
                        ${renderCategoryOptions(roots)}
                    </select>
                    <small class="form-hint">По умолчанию добавляется в выбранную категорию</small>
                </div>
                <div class="form-group">
                    <label>Ключевые слова (через запятую)</label>
                    <input type="text" id="materialKeywords" placeholder="например: премиум, улучшенный">
                </div>
                <div class="form-actions">
                    <button type="button" class="btn btn-secondary" onclick="closeModal()">Отмена</button>
                    <button type="submit" class="btn btn-primary">💾 Сохранить подкатегорию</button>
                </div>
            </form>
        </div>
    `);

  document.getElementById("subMaterialForm").onsubmit = async (e) => {
    e.preventDefault();

    const keywords = document
      .getElementById("materialKeywords")
      .value.split(",")
      .map((k) => k.trim())
      .filter((k) => k);

    const material = {
      name: document.getElementById("materialName").value,
      parent_id:
        parseInt(document.getElementById("materialParent").value) || null,
      keywords: keywords,
    };

    try {
      await createMaterial(material);
      closeModal();
      renderMaterials();
    } catch (err) {
      alert("Ошибка: " + err.message);
    }
  };
}

async function editMaterial(id) {
  try {
    const material = await getMaterial(id);
    const allMaterials = await getMaterials();

    const map = new Map();
    const roots = [];
    allMaterials.forEach((m) => {
      map.set(m.id, { ...m, children: [] });
    });
    allMaterials.forEach((m) => {
      const node = map.get(m.id);
      if (m.parent_id && map.has(m.parent_id)) {
        map.get(m.parent_id).children.push(node);
      } else {
        roots.push(node);
      }
    });

    function isDescendant(nodeId, targetId, map) {
      if (nodeId === targetId) return true;
      const node = map.get(nodeId);
      if (!node || !node.children) return false;
      return node.children.some((child) =>
        isDescendant(child.id, targetId, map),
      );
    }

    function renderCategoryOptions(nodes, level = 0, excludeId = id) {
      if (!nodes || nodes.length === 0) return "";

      return nodes
        .map((node) => {
          if (node.id === excludeId || isDescendant(node.id, excludeId, map))
            return "";
          const indent = "　".repeat(level) + (level > 0 ? "└─ " : "");
          const selected = material.parent_id === node.id ? "selected" : "";
          return `
                    <option value="${node.id}" ${selected}>
                        ${indent}${escapeHtml(node.name)}
                    </option>
                    ${node.children && node.children.length ? renderCategoryOptions(node.children, level + 1, excludeId) : ""}
                `;
        })
        .join("");
    }

    showModal(`
            <div class="material-form-container">
                <h2>✏️ Редактировать материал</h2>
                <form id="editMaterialForm">
                    <div class="form-group">
                        <label>Название материала *</label>
                        <input type="text" id="materialName" value="${escapeHtml(material.name)}" required>
                    </div>
                    <div class="form-group">
                        <label>Родительская категория</label>
                        <select id="materialParent" class="category-select">
                            <option value="">-- Корневая категория --</option>
                            ${renderCategoryOptions(roots)}
                        </select>
                        <small class="form-hint">Выберите новую категорию для перемещения</small>
                    </div>
                    <div class="form-group">
                        <label>Ключевые слова (через запятую)</label>
                        <input type="text" id="materialKeywords" value="${(material.keywords || []).join(", ")}">
                    </div>
                    <div class="form-actions">
                        <button type="button" class="btn btn-secondary" onclick="closeModal()">Отмена</button>
                        <button type="submit" class="btn btn-primary">💾 Сохранить изменения</button>
                    </div>
                </form>
            </div>
        `);

    document.getElementById("editMaterialForm").onsubmit = async (e) => {
      e.preventDefault();

      const keywords = document
        .getElementById("materialKeywords")
        .value.split(",")
        .map((k) => k.trim())
        .filter((k) => k);

      const updatedMaterial = {
        name: document.getElementById("materialName").value,
        parent_id:
          parseInt(document.getElementById("materialParent").value) || null,
        keywords: keywords,
      };

      try {
        await updateMaterial(id, updatedMaterial);
        closeModal();
        renderMaterials();
      } catch (err) {
        alert("Ошибка: " + err.message);
      }
    };
  } catch (err) {
    alert("Ошибка при загрузке материала: " + err.message);
  }
}

// ============================================
// ФУНКЦИИ ДЛЯ КОНТАКТОВ (НЕСКОЛЬКО КОМПАНИЙ)
// ============================================

function addCompanyToContactList() {
  const companySelect = document.getElementById("contactCompanySelect");
  const roleInput = document.getElementById("contactCompanyRole");
  const isPrimaryCheck = document.getElementById("contactCompanyIsPrimary");

  const companyId = parseInt(companySelect.value);
  const companyName = companySelect.options[companySelect.selectedIndex]?.text;
  const role = roleInput.value;
  const isPrimary = isPrimaryCheck.checked;

  if (!companyId) {
    alert("Выберите компанию");
    return;
  }

  if (contactCompaniesList.some((c) => c.id === companyId)) {
    alert("Эта компания уже добавлена");
    return;
  }

  if (isPrimary) {
    contactCompaniesList.forEach((c) => (c.is_primary = false));
  }

  contactCompaniesList.push({
    id: companyId,
    name: companyName,
    role: role,
    is_primary: isPrimary,
  });

  renderContactCompaniesList();

  roleInput.value = "";
  isPrimaryCheck.checked = false;
}

function removeCompanyFromContactList(index) {
  contactCompaniesList.splice(index, 1);
  renderContactCompaniesList();
}

function updateCompanyRoleInContactList(index, role) {
  contactCompaniesList[index].role = role;
}

function updateCompanyPrimaryInContactList(index, isPrimary) {
  if (isPrimary) {
    contactCompaniesList.forEach((c, i) => {
      c.is_primary = i === index;
    });
  }
  renderContactCompaniesList();
}

function renderContactCompaniesList() {
  const container = document.getElementById("contactCompaniesList");
  if (!container) return;

  if (contactCompaniesList.length === 0) {
    container.innerHTML =
      '<div class="empty-companies-list">Нет привязанных компаний</div>';
    return;
  }

  container.innerHTML = contactCompaniesList
    .map(
      (comp, idx) => `
        <div class="contact-company-item">
            <div class="contact-company-info">
                <strong>🏢 ${escapeHtml(comp.name)}</strong>
                <div class="contact-company-fields">
                    <input type="text" 
                           class="company-role-input" 
                           value="${escapeHtml(comp.role || "")}" 
                           placeholder="Должность/роль"
                           onchange="updateCompanyRoleInContactList(${idx}, this.value)">
                    <label class="primary-checkbox-label">
                        <input type="checkbox" 
                               ${comp.is_primary ? "checked" : ""} 
                               onchange="updateCompanyPrimaryInContactList(${idx}, this.checked)">
                        Основной контакт
                    </label>
                </div>
            </div>
            <button type="button" class="btn-remove-company" onclick="removeCompanyFromContactList(${idx})">✕</button>
        </div>
    `,
    )
    .join("");
}

async function loadCompaniesForContactSelect() {
  const companies = await getCompanies();
  const select = document.getElementById("contactCompanySelect");
  if (!select) return;

  select.innerHTML =
    '<option value="">-- Выберите компанию --</option>' +
    companies
      .map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`)
      .join("");
}

async function showAddContactForm() {
  contactCompaniesList = [];

  showModal(`
        <div class="contact-form-container">
            <h2>➕ Добавить контакт</h2>
            <form id="contactForm">
                <div class="form-two-columns">
                    <div class="form-column">
                        <h3>Личная информация</h3>
                        
                        <div class="form-group">
                            <label>Фамилия *</label>
                            <input type="text" id="contactLastName" required>
                        </div>
                        
                        <div class="form-group">
                            <label>Имя *</label>
                            <input type="text" id="contactFirstName" required>
                        </div>
                        
                        <div class="form-group">
                            <label>Отчество</label>
                            <input type="text" id="contactMiddleName">
                        </div>
                        
                        <div class="form-group">
                            <label>Должность</label>
                            <input type="text" id="contactPosition" placeholder="Основная должность">
                        </div>
                        
                        <div class="form-group">
                            <label>Телефон</label>
                            <input type="text" id="contactPhone">
                        </div>
                        
                        <div class="form-group">
                            <label>Email</label>
                            <input type="email" id="contactEmail">
                        </div>
                    </div>
                    
                    <div class="form-column">
                        <h3>Компании</h3>
                        <div class="company-selection">
                            <div class="company-add-form">
                                <select id="contactCompanySelect" class="company-select">
                                    <option value="">-- Выберите компанию --</option>
                                </select>
                                <input type="text" id="contactCompanyRole" placeholder="Должность в компании" class="company-role-input">
                                <label class="primary-checkbox-label">
                                    <input type="checkbox" id="contactCompanyIsPrimary"> Основной контакт
                                </label>
                                <button type="button" class="btn btn-secondary" onclick="addCompanyToContactList()">➕ Добавить компанию</button>
                            </div>
                            
                            <div id="contactCompaniesList" class="contact-companies-list"></div>
                        </div>
                    </div>
                </div>
                
                <div class="form-actions">
                    <button type="button" class="btn btn-secondary" onclick="closeModal()">Отмена</button>
                    <button type="submit" class="btn btn-primary">💾 Сохранить контакт</button>
                </div>
            </form>
        </div>
    `);

  await loadCompaniesForContactSelect();
  renderContactCompaniesList();

  document.getElementById("contactForm").onsubmit = async (e) => {
    e.preventDefault();

    const contact = {
      first_name: document.getElementById("contactFirstName").value,
      last_name: document.getElementById("contactLastName").value,
      middle_name: document.getElementById("contactMiddleName").value,
      position: document.getElementById("contactPosition").value,
      phone: document.getElementById("contactPhone").value,
      email: document.getElementById("contactEmail").value,
      is_main: false,
      companies: contactCompaniesList.map((comp) => ({
        id: comp.id,
        role: comp.role,
        is_primary: comp.is_primary,
      })),
    };

    try {
      await createContact(contact);
      closeModal();
      renderContacts();
    } catch (err) {
      alert("Ошибка: " + err.message);
    }
  };
}

async function editContact(id) {
  try {
    const contact = await getContact(id);

    contactCompaniesList = (contact.companies || []).map((comp) => ({
      id: comp.id,
      name: comp.name,
      role: comp.role,
      is_primary: comp.is_primary || false,
    }));

    showModal(`
            <div class="contact-form-container">
                <h2>✏️ Редактировать контакт</h2>
                <form id="editContactForm">
                    <div class="form-two-columns">
                        <div class="form-column">
                            <h3>Личная информация</h3>
                            
                            <div class="form-group">
                                <label>Фамилия *</label>
                                <input type="text" id="contactLastName" value="${escapeHtml(contact.last_name)}" required>
                            </div>
                            
                            <div class="form-group">
                                <label>Имя *</label>
                                <input type="text" id="contactFirstName" value="${escapeHtml(contact.first_name)}" required>
                            </div>
                            
                            <div class="form-group">
                                <label>Отчество</label>
                                <input type="text" id="contactMiddleName" value="${escapeHtml(contact.middle_name || "")}">
                            </div>
                            
                            <div class="form-group">
                                <label>Должность</label>
                                <input type="text" id="contactPosition" value="${escapeHtml(contact.position || "")}">
                            </div>
                            
                            <div class="form-group">
                                <label>Телефон</label>
                                <input type="text" id="contactPhone" value="${escapeHtml(contact.phone || "")}">
                            </div>
                            
                            <div class="form-group">
                                <label>Email</label>
                                <input type="email" id="contactEmail" value="${escapeHtml(contact.email || "")}">
                            </div>
                        </div>
                        
                        <div class="form-column">
                            <h3>Компании</h3>
                            <div class="company-selection">
                                <div class="company-add-form">
                                    <select id="contactCompanySelect" class="company-select">
                                        <option value="">-- Выберите компанию --</option>
                                    </select>
                                    <input type="text" id="contactCompanyRole" placeholder="Должность в компании" class="company-role-input">
                                    <label class="primary-checkbox-label">
                                        <input type="checkbox" id="contactCompanyIsPrimary"> Основной контакт
                                    </label>
                                    <button type="button" class="btn btn-secondary" onclick="addCompanyToContactList()">➕ Добавить компанию</button>
                                </div>
                                
                                <div id="contactCompaniesList" class="contact-companies-list"></div>
                            </div>
                        </div>
                    </div>
                    
                    <div class="form-actions">
                        <button type="button" class="btn btn-secondary" onclick="closeModal()">Отмена</button>
                        <button type="submit" class="btn btn-primary">💾 Сохранить изменения</button>
                    </div>
                </form>
            </div>
        `);

    await loadCompaniesForContactSelect();
    renderContactCompaniesList();

    document.getElementById("editContactForm").onsubmit = async (e) => {
      e.preventDefault();

      const updatedContact = {
        first_name: document.getElementById("contactFirstName").value,
        last_name: document.getElementById("contactLastName").value,
        middle_name: document.getElementById("contactMiddleName").value,
        position: document.getElementById("contactPosition").value,
        phone: document.getElementById("contactPhone").value,
        email: document.getElementById("contactEmail").value,
        is_main: false,
        companies: contactCompaniesList.map((comp) => ({
          id: comp.id,
          role: comp.role,
          is_primary: comp.is_primary,
        })),
      };

      try {
        await updateContact(id, updatedContact);
        closeModal();
        renderContacts();
      } catch (err) {
        alert("Ошибка: " + err.message);
      }
    };
  } catch (err) {
    alert("Ошибка при загрузке контакта: " + err.message);
  }
}

// ============================================
// ХЕНДЛЕРЫ УДАЛЕНИЯ
// ============================================

async function deleteCompanyHandler(id) {
  if (confirm("Удалить компанию? Это действие нельзя отменить.")) {
    try {
      await deleteCompany(id);
      renderCompanies();
    } catch (err) {
      alert("Ошибка: " + err.message);
    }
  }
}

async function deleteMaterialHandler(id) {
  if (confirm("Удалить материал? Это действие нельзя отменить.")) {
    try {
      await deleteMaterial(id);
      renderMaterials();
    } catch (err) {
      alert("Ошибка: " + err.message);
    }
  }
}

async function deleteContactHandler(id) {
  if (confirm("Удалить контакт? Это действие нельзя отменить.")) {
    try {
      await deleteContact(id);
      renderContacts();
    } catch (err) {
      alert("Ошибка: " + err.message);
    }
  }
}

// ============================================
// МОДАЛЬНОЕ ОКНО
// ============================================

function showModal(content) {
  const modal = document.getElementById("modal");
  const modalBody = document.getElementById("modalBody");
  modalBody.innerHTML = content;
  modal.style.display = "block";
  document.body.classList.add("modal-open");
}

function closeModal() {
  const modal = document.getElementById("modal");
  modal.style.display = "none";
  document.body.classList.remove("modal-open");
}

function handleEscapeKey(e) {
  if (e.key === "Escape") {
    const modal = document.getElementById("modal");
    const authModal = document.getElementById("authModal");
    if (modal && modal.style.display === "block") {
      closeModal();
    }
    if (authModal && authModal.style.display === "block") {
      closeAuthModal();
    }
  }
}

function handleOutsideClick(e) {
  const modal = document.getElementById("modal");
  const authModal = document.getElementById("authModal");
  if (e.target === modal) {
    closeModal();
  }
  if (e.target === authModal) {
    closeAuthModal();
  }
}

// ============================================
// ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// ============================================

function escapeHtml(str) {
  if (!str) return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// ============================================
// НАСТРОЙКА АУТЕНТИФИКАЦИИ
// ============================================

function setupAuthHandlers() {
  const loginBtn = document.getElementById("loginBtn");
  if (loginBtn) {
    const newLoginBtn = loginBtn.cloneNode(true);
    loginBtn.parentNode.replaceChild(newLoginBtn, loginBtn);

    newLoginBtn.addEventListener("click", async (e) => {
      e.preventDefault();
      const username = document.getElementById("loginUsername")?.value;
      const password = document.getElementById("loginPassword")?.value;
      const errorDiv = document.getElementById("loginError");

      if (!username || !password) {
        if (errorDiv)
          errorDiv.textContent = "Введите имя пользователя и пароль";
        return;
      }

      try {
        await login(username, password);
        const authModal = document.getElementById("authModal");
        if (authModal) authModal.style.display = "none";
        updateUIBasedOnAuth();
        await renderCompanies();
        await renderMaterials();
        await renderContacts();
      } catch (err) {
        if (errorDiv) errorDiv.textContent = err.message;
      }
    });
  }

  const registerBtn = document.getElementById("registerBtn");
  if (registerBtn) {
    const newRegisterBtn = registerBtn.cloneNode(true);
    registerBtn.parentNode.replaceChild(newRegisterBtn, registerBtn);

    newRegisterBtn.addEventListener("click", async (e) => {
      e.preventDefault();
      const username = document.getElementById("regUsername")?.value;
      const password = document.getElementById("regPassword")?.value;
      const fullName = document.getElementById("regFullName")?.value;
      const email = document.getElementById("regEmail")?.value;
      const errorDiv = document.getElementById("registerError");

      if (!username || !password) {
        if (errorDiv) errorDiv.textContent = "Заполните обязательные поля";
        return;
      }

      if (password.length < 6) {
        if (errorDiv)
          errorDiv.textContent = "Пароль должен быть не менее 6 символов";
        return;
      }

      try {
        await register(username, password, fullName, email);
        if (errorDiv) {
          errorDiv.style.color = "#48bb78";
          errorDiv.textContent = "Пользователь успешно создан!";
        }
        setTimeout(() => {
          const loginTab = document.querySelector(
            '.auth-tab[data-tab="login"]',
          );
          if (loginTab) loginTab.click();
          const loginUsername = document.getElementById("loginUsername");
          if (loginUsername) loginUsername.value = username;
        }, 1500);
      } catch (err) {
        if (errorDiv) errorDiv.textContent = err.message;
      }
    });
  }

  const logoutBtn = document.getElementById("logoutBtn");
  if (logoutBtn) {
    const newLogoutBtn = logoutBtn.cloneNode(true);
    logoutBtn.parentNode.replaceChild(newLogoutBtn, logoutBtn);

    newLogoutBtn.addEventListener("click", (e) => {
      e.preventDefault();
      logout();
      showAuthModal();
      document.getElementById("companiesList").innerHTML = "";
      document.getElementById("materialsList").innerHTML = "";
      document.getElementById("contactsList").innerHTML = "";
    });
  }

  const authTabs = document.querySelectorAll(".auth-tab");
  authTabs.forEach((tab) => {
    const newTab = tab.cloneNode(true);
    tab.parentNode.replaceChild(newTab, tab);

    newTab.addEventListener("click", () => {
      const tabId = newTab.getAttribute("data-tab");
      document
        .querySelectorAll(".auth-tab")
        .forEach((t) => t.classList.remove("active"));
      document
        .querySelectorAll(".auth-form")
        .forEach((f) => f.classList.remove("active"));
      newTab.classList.add("active");
      const activeForm = document.getElementById(`${tabId}Form`);
      if (activeForm) activeForm.classList.add("active");
    });
  });

  const closeAuthModalBtn = document.getElementById("closeAuthModal");
  if (closeAuthModalBtn) {
    closeAuthModalBtn.addEventListener("click", closeAuthModal);
  }
}

// ============================================
// ИНИЦИАЛИЗАЦИЯ
// ============================================

document.addEventListener("DOMContentLoaded", async () => {
  const savedUser = localStorage.getItem("currentUser");
  if (savedUser) {
    try {
      currentUser = JSON.parse(savedUser);
    } catch (e) {}
  }

  authToken = localStorage.getItem("authToken");
  updateUIBasedOnAuth();
  setupAuthHandlers();

  if (!isAuthenticated()) {
    showAuthModal();
    return;
  }

  try {
    const user = await getCurrentUser();
    if (!user) throw new Error("Не удалось получить пользователя");
    currentUser = user;

    await renderCompanies();
    await renderMaterials();
    await renderContacts();

    // Навигация по вкладкам
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document
          .querySelectorAll(".tab-btn")
          .forEach((b) => b.classList.remove("active"));
        document
          .querySelectorAll(".tab-content")
          .forEach((c) => c.classList.remove("active"));

        btn.classList.add("active");
        const tabId = btn.getAttribute("data-tab");
        document.getElementById(tabId).classList.add("active");

        if (tabId === "companies") renderCompanies();
        if (tabId === "materials") renderMaterials();
        if (tabId === "contacts") renderContacts();
      });
    });

    // Поиск
    const doSearchBtn = document.getElementById("doSearch");
    if (doSearchBtn) {
      doSearchBtn.addEventListener("click", doSearch);
    }

    const searchMaterials = document.getElementById("searchMaterials");
    if (searchMaterials) {
      searchMaterials.addEventListener("keypress", (e) => {
        if (e.key === "Enter") doSearch();
      });
    }

    // Поиск в компаниях и контактах
    const searchCompaniesInput = document.getElementById("searchCompanies");
    if (searchCompaniesInput) {
      searchCompaniesInput.addEventListener("input", renderCompanies);
    }

    const searchContactsInput = document.getElementById("searchContacts");
    if (searchContactsInput) {
      searchContactsInput.addEventListener("input", renderContacts);
    }

    // Кнопки добавления
    const addCompanyBtn = document.getElementById("addCompanyBtn");
    if (addCompanyBtn) {
      addCompanyBtn.addEventListener("click", showAddCompanyForm);
    }

    const addMaterialBtn = document.getElementById("addMaterialBtn");
    if (addMaterialBtn) {
      addMaterialBtn.addEventListener("click", () => showAddMaterialForm());
    }

    const addCategoryBtn = document.getElementById("addCategoryBtn");
    if (addCategoryBtn) {
      addCategoryBtn.addEventListener("click", () => showAddMaterialForm());
    }

    const addContactBtn = document.getElementById("addContactBtn");
    if (addContactBtn) {
      addContactBtn.addEventListener("click", showAddContactForm);
    }

    // Закрытие модальных окон
    const closeModalBtn = document.querySelector("#modal .close");
    if (closeModalBtn) {
      closeModalBtn.addEventListener("click", closeModal);
    }

    window.addEventListener("click", handleOutsideClick);
    document.addEventListener("keydown", handleEscapeKey);
  } catch (err) {
    console.error("Ошибка инициализации:", err);
    logout();
    showAuthModal();
  }
});
