const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = 3000;
const db = new sqlite3.Database('./database.db');

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// --- Создание таблиц ---
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    login TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    fio TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT NOT NULL,
    role TEXT DEFAULT 'user'
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    course TEXT NOT NULL,
    start_date TEXT NOT NULL,
    payment TEXT NOT NULL,
    status TEXT DEFAULT 'Новая',
    FOREIGN KEY(user_id) REFERENCES users(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    request_id INTEGER NOT NULL,
    text TEXT NOT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id),
    FOREIGN KEY(request_id) REFERENCES requests(id)
  )`);
});

function ok(res, data = {}) {
  res.json({ success: true, ...data });
}

function fail(res, message) {
  res.json({ success: false, message });
}

// --- Регистрация ---
app.post('/api/register', (req, res) => {
  const { login, password, fio, phone, email } = req.body;

  if (!/^[A-Za-z0-9]{6,}$/.test(login)) return fail(res, 'Логин: латиница и цифры, минимум 6 символов');
  if (!password || password.length < 8) return fail(res, 'Пароль должен быть минимум 8 символов');
  if (!/^[А-Яа-яЁё\s]+$/.test(fio)) return fail(res, 'ФИО: только кириллица и пробелы');
  if (!/^8\(\d{3}\)\d{3}-\d{2}-\d{2}$/.test(phone)) return fail(res, 'Телефон в формате 8(XXX)XXX-XX-XX');
  if (!/^\S+@\S+\.\S+$/.test(email)) return fail(res, 'Некорректный email');

  db.run(
    'INSERT INTO users(login, password, fio, phone, email) VALUES (?, ?, ?, ?, ?)',
    [login, password, fio, phone, email],
    function (err) {
      if (err) return fail(res, 'Такой логин уже существует');
      ok(res, { userId: this.lastID });
    }
  );
});

// --- Вход ---
app.post('/api/login', (req, res) => {
  const { login, password } = req.body;

  if (login === 'Admin' && password === 'KorokNET') {
    return ok(res, { user: { id: 0, login: 'Admin', fio: 'Администратор', role: 'admin' } });
  }

  db.get('SELECT * FROM users WHERE login = ? AND password = ?', [login, password], (err, user) => {
    if (!user) return fail(res, 'Неверный логин или пароль');
    ok(res, { user });
  });
});

// --- Создать заявку ---
app.post('/api/requests', (req, res) => {
  const { user_id, course, start_date, payment } = req.body;

  if (!user_id) return fail(res, 'Сначала войдите в систему');
  if (!course || !start_date || !payment) return fail(res, 'Заполните все поля заявки');
  if (!/^\d{2}\.\d{2}\.\d{4}$/.test(start_date)) return fail(res, 'Дата должна быть в формате ДД.ММ.ГГГГ');

  db.run(
    'INSERT INTO requests(user_id, course, start_date, payment) VALUES (?, ?, ?, ?)',
    [user_id, course, start_date, payment],
    function (err) {
      if (err) return fail(res, 'Ошибка создания заявки');
      ok(res, { requestId: this.lastID });
    }
  );
});

// --- Заявки пользователя ---
app.get('/api/requests/:userId', (req, res) => {
  db.all(
    `SELECT r.*, rv.text AS review
     FROM requests r
     LEFT JOIN reviews rv ON rv.request_id = r.id
     WHERE r.user_id = ?
     ORDER BY r.id DESC`,
    [req.params.userId],
    (err, rows) => ok(res, { requests: rows || [] })
  );
});

// --- Все заявки для админа ---
app.get('/api/admin/requests', (req, res) => {
  db.all(
    `SELECT r.*, u.login, u.fio, u.phone, u.email
     FROM requests r
     JOIN users u ON u.id = r.user_id
     ORDER BY r.id DESC`,
    [],
    (err, rows) => ok(res, { requests: rows || [] })
  );
});

// --- Смена статуса ---
app.post('/api/admin/status', (req, res) => {
  const { id, status } = req.body;
  db.run('UPDATE requests SET status = ? WHERE id = ?', [status, id], () => ok(res));
});

// --- Отзыв ---
app.post('/api/reviews', (req, res) => {
  const { user_id, request_id, text } = req.body;
  if (!text || text.trim().length < 3) return fail(res, 'Введите текст отзыва');

  db.get('SELECT * FROM requests WHERE id = ? AND user_id = ?', [request_id, user_id], (err, request) => {
    if (!request) return fail(res, 'Заявка не найдена');
    if (request.status !== 'Обучение завершено') return fail(res, 'Отзыв доступен только после завершения обучения');

    db.run(
      'INSERT INTO reviews(user_id, request_id, text) VALUES (?, ?, ?)',
      [user_id, request_id, text],
      err => err ? fail(res, 'Отзыв уже добавлен или ошибка сохранения') : ok(res)
    );
  });
});

app.listen(PORT, () => {
  console.log(`Сервер запущен: http://localhost:${PORT}`);
});
