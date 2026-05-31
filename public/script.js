let user = JSON.parse(localStorage.getItem('user'));
let slideIndex = 0;
const slides = [
  'https://placehold.co/800x300?text=Web+Design',
  'https://placehold.co/800x300?text=Programming',
  'https://placehold.co/800x300?text=Database',
  'https://placehold.co/800x300?text=Online+Courses'
];

function api(url, method = 'GET', body = null) {
  return fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : null
  }).then(res => res.json());
}

function showPage(id) {
  ['loginPage', 'registerPage', 'userPage', 'adminPage'].forEach(p => {
    document.getElementById(p).classList.add('hide');
  });
  document.getElementById(id).classList.remove('hide');
  document.getElementById('logoutBtn').classList.toggle('hide', !user);
}

function register() {
  api('/api/register', 'POST', {
    login: regLogin.value,
    password: regPassword.value,
    fio: regFio.value,
    phone: regPhone.value,
    email: regEmail.value
  }).then(data => {
    regMsg.textContent = data.success ? 'Пользователь создан. Теперь войдите.' : data.message;
    if (data.success) showPage('loginPage');
  });
}

function login() {
  api('/api/login', 'POST', {
    login: loginLogin.value,
    password: loginPassword.value
  }).then(data => {
    if (!data.success) return loginMsg.textContent = data.message;
    user = data.user;
    localStorage.setItem('user', JSON.stringify(user));
    start();
  });
}

function logout() {
  user = null;
  localStorage.removeItem('user');
  showPage('loginPage');
}

function createRequest() {
  api('/api/requests', 'POST', {
    user_id: user.id,
    course: course.value,
    start_date: startDate.value,
    payment: payment.value
  }).then(data => {
    requestMsg.textContent = data.success ? 'Заявка отправлена' : data.message;
    if (data.success) {
      course.value = '';
      startDate.value = '';
      payment.value = '';
      loadMyRequests();
    }
  });
}

function loadMyRequests() {
  api('/api/requests/' + user.id).then(data => {
    myRequests.innerHTML = '';
    data.requests.forEach(r => {
      const div = document.createElement('div');
      div.className = 'item';
      div.innerHTML = `
        <b>${r.course}</b><br>
        Дата начала: ${r.start_date}<br>
        Оплата: ${r.payment}<br>
        Статус: <span class="status">${r.status}</span><br>
        ${r.review ? '<p><b>Отзыв:</b> ' + r.review + '</p>' : ''}
        ${r.status === 'Обучение завершено' && !r.review ? `
          <textarea id="review${r.id}" placeholder="Оставьте отзыв"></textarea>
          <button onclick="sendReview(${r.id})">Отправить отзыв</button>
        ` : ''}
      `;
      myRequests.appendChild(div);
    });
  });
}

function sendReview(id) {
  const text = document.getElementById('review' + id).value;
  api('/api/reviews', 'POST', { user_id: user.id, request_id: id, text }).then(data => {
    alert(data.success ? 'Отзыв сохранен' : data.message);
    loadMyRequests();
  });
}

function loadAdminRequests() {
  api('/api/admin/requests').then(data => {
    const q = adminSearch.value.toLowerCase();
    adminRequests.innerHTML = '';
    data.requests
      .filter(r => r.fio.toLowerCase().includes(q) || r.course.toLowerCase().includes(q))
      .forEach(r => {
        const div = document.createElement('div');
        div.className = 'item';
        div.innerHTML = `
          <b>${r.fio}</b> (${r.login})<br>
          ${r.phone} | ${r.email}<br>
          Курс: ${r.course}<br>
          Дата: ${r.start_date}<br>
          Оплата: ${r.payment}<br>
          Статус:
          <select onchange="changeStatus(${r.id}, this.value)">
            <option ${r.status === 'Новая' ? 'selected' : ''}>Новая</option>
            <option ${r.status === 'Идет обучение' ? 'selected' : ''}>Идет обучение</option>
            <option ${r.status === 'Обучение завершено' ? 'selected' : ''}>Обучение завершено</option>
          </select>
        `;
        adminRequests.appendChild(div);
      });
  });
}

function changeStatus(id, status) {
  api('/api/admin/status', 'POST', { id, status }).then(() => loadAdminRequests());
}

function nextSlide() {
  slideIndex = (slideIndex + 1) % slides.length;
  slide.src = slides[slideIndex];
}

function prevSlide() {
  slideIndex = (slideIndex - 1 + slides.length) % slides.length;
  slide.src = slides[slideIndex];
}

setInterval(nextSlide, 3000);

function start() {
  if (!user) return showPage('loginPage');
  if (user.role === 'admin') {
    showPage('adminPage');
    loadAdminRequests();
  } else {
    showPage('userPage');
    loadMyRequests();
  }
}

start();
