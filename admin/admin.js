/* ======================================================================
   Дверной тренд — локальная панель управления
   ====================================================================== */
(function () {
    'use strict';

    var CATEGORY_LABELS = {
        entrance: 'Входные двери',
        interior: 'Межкомнатные двери',
        mirror: 'Зеркала',
        hardware: 'Фурнитура'
    };
    var CATEGORY_ORDER = ['entrance', 'interior', 'mirror', 'hardware'];
    var PRODUCT_SUBCATS = {
        entrance: [['', 'Без подраздела'], ['entrance-flat', 'Для квартиры'], ['entrance-house', 'Для частного дома']],
        interior: [['', 'Без подраздела'], ['hidden', 'Скрытого монтажа']],
        mirror: [['', 'Без подраздела']],
        hardware: [['', 'Без подраздела']]
    };
    var SUBCAT_ORDER = {
        entrance: [null, 'entrance-flat', 'entrance-house'],
        interior: [null, 'hidden'],
        mirror: [null],
        hardware: [null]
    };
    var BADGES = ['Хит', 'Новинка', 'Выгодно', 'Под заказ'];
    var SLIDE_POSITION_LABELS = {
        'center': 'По центру',
        'center-low': 'Центр, ниже',
        'center-top': 'Центр, выше',
        'left-top': 'Слева сверху',
        'top': 'Сверху'
    };
    var LEAD_STATUS_LABELS = { new: 'Новая', progress: 'В работе', done: 'Выполнена' };
    var LEAD_TYPE_LABELS = { callback: 'Обратный звонок', measure: 'Замер', order: 'Заказ двери' };
    var DOOR_TYPE_LABELS = { entrance: 'Входные', interior: 'Межкомнатные', both: 'И входные, и межкомнатные' };
    var RU_MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
    var VIEW_TITLES = {
        dashboard: ['Панель управления', 'Обзор'],
        products: ['Наполнение', 'Каталог'],
        blog: ['Блог', 'Статьи'],
        reviews: ['Доверие', 'Отзывы'],
        slides: ['Главная страница', 'Баннеры'],
        leads: ['Клиенты', 'Заявки'],
        contacts: ['Связь с клиентами', 'Контакты'],
        publish: ['Выпуск на сайт', 'Публикация']
    };

    var state = {
        inApp: false,
        username: '',
        currentView: 'dashboard',
        products: [],
        site: { settings: {}, slides: [], blogPosts: [], reviews: [] },
        leads: [],
        system: { github: {}, telegram: {} },
        publish: {},
        productFilter: 'all',
        productSearch: '',
        leadFilter: 'all'
    };

    var modalCloseResolver = null;
    var lastFocusedElement = null;
    var publishBusy = false;
    var toastTimer = null;

    function $(selector, root) {
        return (root || document).querySelector(selector);
    }

    function $$(selector, root) {
        return Array.prototype.slice.call((root || document).querySelectorAll(selector));
    }

    function escapeHtml(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function icon(name, extraClass) {
        return '<svg class="icon' + (extraClass ? ' ' + extraClass : '') + '"><use href="#i-' + name + '"/></svg>';
    }

    function plural(n, forms) {
        var abs = Math.abs(Number(n) || 0) % 100;
        var last = abs % 10;
        if (abs > 10 && abs < 20) return forms[2];
        if (last > 1 && last < 5) return forms[1];
        if (last === 1) return forms[0];
        return forms[2];
    }

    function formatDateRu(value) {
        var text = String(value || '');
        var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
        if (!match) return text;
        var month = parseInt(match[2], 10);
        var day = parseInt(match[3], 10);
        if (!month || !day || month > 12) return text;
        return day + ' ' + RU_MONTHS[month - 1] + ' ' + match[1];
    }

    function formatDateTime(iso) {
        if (!iso) return '';
        var d = new Date(iso);
        if (isNaN(d.getTime())) return String(iso);
        return d.toLocaleString('ru-RU', {
            day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
        });
    }

    function todayIso() {
        var d = new Date();
        var month = String(d.getMonth() + 1).padStart(2, '0');
        var day = String(d.getDate()).padStart(2, '0');
        return d.getFullYear() + '-' + month + '-' + day;
    }

    function todayRu() {
        var d = new Date();
        return d.getDate() + ' ' + RU_MONTHS[d.getMonth()] + ' ' + d.getFullYear();
    }

    function priceLabel(price) {
        return typeof price === 'number' ? price.toLocaleString('ru-RU') + ' ₽' : 'Цена по запросу';
    }

    function categoryLabel(category) {
        return CATEGORY_LABELS[category] || 'Товар';
    }

    function subcategoryLabel(subcat) {
        if (subcat === 'entrance-flat') return 'Для квартиры';
        if (subcat === 'entrance-house') return 'Для частного дома';
        if (subcat === 'hidden') return 'Скрытого монтажа';
        return '';
    }

    function imageUrl(folder, slug, version) {
        if (!slug) return '';
        if (/^data:image\//.test(String(slug))) return String(slug);
        return '../images/' + folder + '/' + encodeURIComponent(slug) + '.jpg' +
            (version ? '?v=' + encodeURIComponent(version) : '');
    }

    function phoneLink(phone) {
        var digits = String(phone || '').replace(/\D/g, '');
        if (digits.length === 11 && (digits[0] === '8' || digits[0] === '7')) return 'tel:+7' + digits.slice(1);
        if (digits.length === 10) return 'tel:+7' + digits;
        return 'tel:' + digits;
    }

    function imagePlaceholder(text) {
        return '<div>' + icon('image', 'hint-icon') + escapeHtml(text) + '</div>';
    }

    function emptyState(title, text, actionHtml) {
        return '<div class="empty-state">' +
            icon('inbox') +
            '<h3>' + escapeHtml(title) + '</h3>' +
            '<p>' + escapeHtml(text) + '</p>' +
            (actionHtml || '') +
            '</div>';
    }

    function toast(message, kind) {
        var el = $('#toast');
        if (!el) return;
        var type = kind === 'error' ? 'error' : (kind === 'warn' ? 'warn' : '');
        el.textContent = message;
        el.className = 'toast show' + (type ? ' ' + type : '');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () {
            el.className = 'toast' + (type ? ' ' + type : '');
        }, 4300);
    }

    function setAuthError(message) {
        var el = $('#authError');
        if (!el) return;
        el.textContent = message || '';
        el.hidden = !message;
    }

    /* ------------------------------------------------------------------
       HTTP
       ------------------------------------------------------------------ */

    function parseResponse(response) {
        return response.text().then(function (text) {
            var data = null;
            if (text) {
                try { data = JSON.parse(text); } catch (e) { data = null; }
            }
            if (!response.ok) {
                var message = (data && data.error) || ('Ошибка ' + response.status);
                var error = new Error(message);
                error.status = response.status;
                throw error;
            }
            return data;
        });
    }

    function authRequest(path, options) {
        var opts = options || {};
        var headers = new Headers(opts.headers || {});
        var config = { method: opts.method || 'GET', credentials: 'same-origin', cache: 'no-store', headers: headers };
        if (opts.body !== undefined) {
            if (typeof opts.body === 'string') {
                config.body = opts.body;
            } else {
                headers.set('Content-Type', 'application/json');
                config.body = JSON.stringify(opts.body);
            }
        }
        if (config.method !== 'GET') headers.set('X-Requested-With', 'dvernoi-admin');
        return fetch(path, config).then(parseResponse);
    }

    function api(path, options) {
        return authRequest(path, options).catch(function (error) {
            if (error.status === 401 && state.inApp) {
                state.inApp = false;
                closeModal();
                resetAppForms();
                showLogin('Сессия истекла. Войдите снова.');
            }
            throw error;
        });
    }

    function runWithButton(button, busyText, task) {
        if (!button || button.disabled) return Promise.resolve();
        var original = button.dataset.originalLabel || button.textContent;
        button.dataset.originalLabel = original;
        button.disabled = true;
        button.textContent = busyText;
        return Promise.resolve().then(task).finally(function () {
            button.disabled = false;
            button.textContent = original;
            delete button.dataset.originalLabel;
        });
    }

    /* ------------------------------------------------------------------
       Авторизация
       ------------------------------------------------------------------ */

    function bindEvents() {
        document.addEventListener('click', onClick);
        document.addEventListener('change', onChange);
        document.addEventListener('keydown', onKeyDown);

        $('#loginForm').addEventListener('submit', onLoginSubmit);
        $('#setupForm').addEventListener('submit', onSetupSubmit);
        $('#contactsForm').addEventListener('submit', onContactsSubmit);
        $('#githubForm').addEventListener('submit', onGithubSubmit);
        $('#telegramForm').addEventListener('submit', onTelegramSubmit);
        $('#passwordForm').addEventListener('submit', onPasswordSubmit);
        $('#ghTest').addEventListener('click', onGithubTest);
        $('#mobileNav').addEventListener('change', function (e) { navigate(e.target.value); });
        $('#productSearch').addEventListener('input', function (e) {
            state.productSearch = e.target.value;
            renderProductList();
        });
    }

    function init() {
        bindEvents();
        var storedUser = '';
        try { storedUser = localStorage.getItem('dvernoi_admin_user') || ''; } catch (e) {}
        if (storedUser) $('#loginUsername').value = storedUser;

        authRequest('/api/session').then(function (session) {
            if (!session.initialized) {
                showSetup();
            } else if (!session.authenticated) {
                showLogin();
            } else {
                enterApp(session.username);
            }
        }).catch(function (error) {
            showLogin('Нет связи с локальным сервером. Запустите админку ярлыком «Дверной тренд — админка». ' + error.message);
        });
    }

    function setAuthView(mode, message) {
        $('#authView').hidden = false;
        $('#appView').hidden = true;
        $('#modalRoot').hidden = true;
        document.body.classList.remove('modal-open');
        state.inApp = false;
        setAuthError(message || '');

        if (mode === 'setup') {
            $('#loginForm').hidden = true;
            $('#setupForm').hidden = false;
            $('#authEyebrow').textContent = 'Первый запуск';
            $('#authTitle').textContent = 'Создайте доступ';
            $('#authSubtitle').textContent = 'Придумайте логин и пароль менеджера. Они сохранятся только на этом компьютере.';
            setTimeout(function () { $('#setupUsername').focus(); }, 40);
        } else {
            $('#setupForm').hidden = true;
            $('#loginForm').hidden = false;
            $('#authEyebrow').textContent = 'Панель управления';
            $('#authTitle').textContent = 'Вход в панель';
            $('#authSubtitle').textContent = 'Введите логин и пароль менеджера.';
            var stored = '';
            try { stored = localStorage.getItem('dvernoi_admin_user') || ''; } catch (e) {}
            if (stored && !$('#loginUsername').value) $('#loginUsername').value = stored;
            setTimeout(function () { $('#loginUsername').focus(); }, 40);
        }
    }

    function showSetup() {
        setAuthView('setup');
    }

    function showLogin(message) {
        setAuthView('login', message);
        var password = $('#loginPassword');
        if (password) password.value = '';
    }

    function resetAppForms() {
        ['loginForm', 'setupForm', 'contactsForm', 'githubForm', 'telegramForm', 'passwordForm'].forEach(function (id) {
            var form = document.getElementById(id);
            if (form) form.reset();
        });
        state.products = [];
        state.leads = [];
        state.site = { settings: {}, slides: [], blogPosts: [], reviews: [] };
        state.system = { github: {}, telegram: {} };
        state.publish = {};
    }

    function onSetupSubmit(event) {
        event.preventDefault();
        setAuthError('');
        var username = $('#setupUsername').value.trim();
        var password = $('#setupPassword').value;
        var repeat = $('#setupPassword2').value;
        if (!username) { setAuthError('Укажите логин'); return; }
        if (password.length < 8) { setAuthError('Пароль должен быть не короче 8 символов'); return; }
        if (password !== repeat) { setAuthError('Пароли не совпадают'); return; }

        var button = $('#setupSubmit');
        runWithButton(button, 'Создаю доступ…', function () {
            return authRequest('/api/setup', { method: 'POST', body: { username: username, password: password } })
                .then(function (result) {
                    try { localStorage.setItem('dvernoi_admin_user', result.username); } catch (e) {}
                    $('#setupPassword').value = '';
                    $('#setupPassword2').value = '';
                    return enterApp(result.username);
                })
                .catch(function (error) { setAuthError(error.message); });
        });
    }

    function onLoginSubmit(event) {
        event.preventDefault();
        setAuthError('');
        var username = $('#loginUsername').value.trim();
        var password = $('#loginPassword').value;
        if (!username || !password) { setAuthError('Введите логин и пароль'); return; }

        var button = $('#loginSubmit');
        runWithButton(button, 'Вхожу…', function () {
            return authRequest('/api/login', { method: 'POST', body: { username: username, password: password } })
                .then(function (result) {
                    try { localStorage.setItem('dvernoi_admin_user', result.username); } catch (e) {}
                    $('#loginPassword').value = '';
                    return enterApp(result.username);
                })
                .catch(function (error) { setAuthError(error.message); });
        });
    }

    function enterApp(username) {
        state.username = username || '';
        state.inApp = true;
        $('#authView').hidden = true;
        $('#appView').hidden = false;
        $('#dashGreeting').textContent = 'Здравствуйте' + (username ? ', ' + username : '') + '!';
        return loadAll().then(function () {
            navigate('dashboard');
        }).catch(function (error) {
            toast('Не удалось загрузить данные: ' + error.message, 'error');
        });
    }

    function logout() {
        closeModal();
        return authRequest('/api/logout', { method: 'POST' }).catch(function () {}).then(function () {
            resetAppForms();
            state.currentView = 'dashboard';
            showLogin();
        });
    }

    /* ------------------------------------------------------------------
       Загрузка и навигация
       ------------------------------------------------------------------ */

    function normalizeSite(site) {
        var result = site && typeof site === 'object' ? site : {};
        result.settings = result.settings && typeof result.settings === 'object' ? result.settings : {};
        result.slides = Array.isArray(result.slides) ? result.slides : [];
        result.blogPosts = Array.isArray(result.blogPosts) ? result.blogPosts : [];
        result.reviews = Array.isArray(result.reviews) ? result.reviews : [];
        return result;
    }

    function loadAll() {
        return Promise.all([
            api('/api/content'),
            api('/api/leads'),
            api('/api/system'),
            api('/api/publish/status')
        ]).then(function (results) {
            state.products = Array.isArray(results[0].products) ? results[0].products : [];
            state.site = normalizeSite(results[0].site);
            state.leads = Array.isArray(results[1].leads) ? results[1].leads : [];
            state.system = results[2] || { github: {}, telegram: {} };
            state.system.github = state.system.github || {};
            state.system.telegram = state.system.telegram || {};
            state.publish = results[3] || {};
            renderShell();
            renderView(state.currentView);
        });
    }

    function reloadAndRender() {
        return loadAll();
    }

    function renderShell() {
        if (!state.inApp) return;
        $('#dashGreeting').textContent = 'Здравствуйте' + (state.username ? ', ' + state.username : '') + '!';

        setText('#statProducts', state.products.length);
        setText('#statBlog', state.site.blogPosts.length);
        setText('#statReviews', state.site.reviews.length);
        var newLeads = state.leads.filter(function (lead) { return (lead.status || 'new') === 'new'; }).length;
        setText('#statLeads', newLeads);

        var badge = $('[data-count="leadsNew"]');
        if (badge) {
            badge.textContent = String(newLeads);
            badge.hidden = newLeads === 0;
        }
        updatePublishButtons();
    }

    function setText(selector, value) {
        var el = $(selector);
        if (el) el.textContent = String(value);
    }

    function navigate(view) {
        if (!VIEW_TITLES[view]) view = 'dashboard';
        state.currentView = view;
        $$('.view').forEach(function (section) {
            section.hidden = false;
            section.classList.toggle('active', section.getAttribute('data-view') === view);
        });
        $$('.nav-item').forEach(function (button) {
            var active = button.getAttribute('data-view') === view;
            button.classList.toggle('active', active);
            if (active) button.setAttribute('aria-current', 'page');
            else button.removeAttribute('aria-current');
        });
        var mobileNav = $('#mobileNav');
        if (mobileNav) mobileNav.value = view;
        var titles = VIEW_TITLES[view];
        setText('#topKicker', titles[0]);
        setText('#topTitle', titles[1]);
        renderView(view);
        window.scrollTo(0, 0);
    }

    function renderView(view) {
        if (view === 'dashboard') renderDashboard();
        else if (view === 'products') renderProductsView();
        else if (view === 'blog') renderBlogView();
        else if (view === 'reviews') renderReviewsView();
        else if (view === 'slides') renderSlidesView();
        else if (view === 'leads') renderLeadsView();
        else if (view === 'contacts') renderContactsView();
        else if (view === 'publish') renderPublishView();
    }

    /* ------------------------------------------------------------------
       Обзор
       ------------------------------------------------------------------ */

    function renderDashboard() {
        renderDashboardLeads();
        renderPublishSummary($('#dashboardPublish'), true);
        updatePublishButtons();
    }

    function renderDashboardLeads() {
        var box = $('#dashboardLeads');
        if (!box) return;
        var leads = state.leads.slice().sort(compareLeads).slice(0, 4);
        if (!leads.length) {
            box.innerHTML = emptyState('Пока нет заявок', 'Заявки с форм сайта появятся здесь, когда сайт открыт через эту админку.');
            return;
        }
        box.innerHTML = leads.map(function (lead) {
            var name = (lead.data && lead.data.name) || 'Без имени';
            var type = LEAD_TYPE_LABELS[lead.type] || lead.type || 'Заявка';
            return '<button type="button" class="mini-lead" data-view="leads">' +
                '<span class="mini-lead-icon">' + icon(leadIcon(lead.type)) + '</span>' +
                '<span class="mini-lead-main">' +
                '<span class="mini-lead-name">' + escapeHtml(name) + ' · ' + escapeHtml(type) + '</span>' +
                '<span class="mini-lead-sub">' + escapeHtml((lead.data && lead.data.phone) || 'Телефон не указан') + '</span>' +
                '</span>' +
                '<span class="mini-lead-side">' +
                '<span class="status-pill ' + escapeHtml(lead.status || 'new') + '">' + escapeHtml(LEAD_STATUS_LABELS[lead.status] || 'Новая') + '</span>' +
                '<span class="mini-lead-date">' + escapeHtml(lead.date || '') + '</span>' +
                '</span>' +
                '</button>';
        }).join('');
    }

    function leadIcon(type) {
        if (type === 'callback') return 'phone';
        if (type === 'order') return 'door';
        return 'inbox';
    }

    function compareLeads(a, b) {
        var ad = a.createdAt || '';
        var bd = b.createdAt || '';
        if (ad === bd) {
            return Number(b.id || 0) - Number(a.id || 0);
        }
        return String(bd).localeCompare(String(ad));
    }

    /* ------------------------------------------------------------------
       Публикация: статус
       ------------------------------------------------------------------ */

    function publishSummaryHtml(includeButtons) {
        var p = state.publish || {};
        var tokenSet = !!p.tokenSet;
        var dirty = Number(p.dirty || 0);
        var html = '';

        if (!tokenSet) {
            html += '<div class="publish-box off">' + icon('cloud') + '<div>' +
                '<strong>Публикация не настроена</strong>' +
                '<span>Изменения сохраняются только на этом компьютере. Чтобы обновлять сайт, нужен доступ к GitHub.</span>' +
                (includeButtons ? '<button type="button" class="link-btn" data-view="publish">Настроить публикацию →</button>' : '') +
                '</div></div>';
        } else if (dirty > 0) {
            html += '<div class="publish-box dirty">' + icon('cloud') + '<div>' +
                '<strong>Есть неопубликованные изменения</strong>' +
                '<span>Файлов к отправке: ' + escapeHtml(String(dirty)) + '. Нажмите «Опубликовать на сайт», чтобы обновить посетителей.</span>' +
                (includeButtons ? '<div class="publish-actions"><button type="button" class="btn btn-primary btn-sm" data-action="publish">Опубликовать</button><button type="button" class="link-btn" data-view="publish">Подробнее</button></div>' : '') +
                '</div></div>';
        } else {
            html += '<div class="publish-box ok">' + icon('check') + '<div>' +
                '<strong>На сайте последняя версия</strong>' +
                '<span>Все сохранённые изменения уже отправлены на GitHub Pages.</span>' +
                '</div></div>';
        }

        if (p.lastPublish) {
            html += '<p class="hint" style="margin-top: 11px;">Последняя публикация: ' +
                escapeHtml(formatDateTime(p.lastPublish)) +
                (p.branch ? ' · ветка ' + escapeHtml(p.branch) : '') + '</p>';
        }
        return html;
    }

    function renderPublishSummary(container, includeButtons) {
        if (!container) return;
        container.innerHTML = publishSummaryHtml(includeButtons);
    }

    function updatePublishButtons() {
        var allowed = !!state.publish.tokenSet && Number(state.publish.dirty || 0) > 0 && !publishBusy;
        $$('[data-action="publish"]').forEach(function (button) {
            if (!button.dataset.originalLabel) {
                button.dataset.originalLabel = button.textContent;
            }
            button.disabled = !allowed;
            button.textContent = publishBusy ? 'Публикую…' : button.dataset.originalLabel;
        });
    }

    /* ------------------------------------------------------------------
       Каталог
       ------------------------------------------------------------------ */

    function productImage(p) {
        return p && p.image ? imageUrl('products', p.image, p.imageVersion) : '';
    }

    function renderProductsView() {
        var search = $('#productSearch');
        if (search && search.value !== state.productSearch) search.value = state.productSearch;
        renderProductFilters();
        renderProductList();
    }

    function renderProductFilters() {
        var box = $('#productFilters');
        if (!box) return;
        var counts = {};
        state.products.forEach(function (p) {
            counts[p.category] = (counts[p.category] || 0) + 1;
        });
        var chips = [['all', 'Все', state.products.length]];
        CATEGORY_ORDER.forEach(function (cat) {
            chips.push([cat, CATEGORY_LABELS[cat], counts[cat] || 0]);
        });
        box.innerHTML = chips.map(function (chip) {
            return '<button type="button" class="chip' + (state.productFilter === chip[0] ? ' active' : '') +
                '" data-action="product-filter" data-filter="' + escapeHtml(chip[0]) + '">' +
                escapeHtml(chip[1]) + ' <em>' + escapeHtml(String(chip[2])) + '</em></button>';
        }).join('');
    }

    function renderProductList() {
        var box = $('#productList');
        if (!box) return;
        var query = String(state.productSearch || '').trim().toLowerCase();
        var items = state.products.filter(function (p) {
            if (state.productFilter !== 'all' && p.category !== state.productFilter) return false;
            if (!query) return true;
            return [p.title, p.brand, (p.specs || []).join(' '), p.desc].some(function (part) {
                return String(part || '').toLowerCase().indexOf(query) >= 0;
            });
        });
        var countEl = $('#productCount');
        if (countEl) {
            countEl.textContent = items.length + ' ' + plural(items.length, ['товар', 'товара', 'товаров']);
        }
        if (!items.length) {
            box.innerHTML = emptyState(
                'Ничего не найдено',
                'Попробуйте изменить поисковый запрос или выбрать другой раздел.',
                '<button type="button" class="btn btn-primary btn-sm" data-action="add-product">' + icon('plus') + ' Добавить товар</button>'
            );
            return;
        }

        var html = '';
        CATEGORY_ORDER.forEach(function (cat) {
            var catItems = items.filter(function (p) { return p.category === cat; });
            if (!catItems.length) return;
            html += '<div class="product-group">' +
                '<div class="group-title">' + escapeHtml(categoryLabel(cat)) + '<span class="group-count">' + catItems.length + '</span></div>' +
                '<div class="group-body">';
            var subOrder = (SUBCAT_ORDER[cat] || [null]).slice();
            catItems.forEach(function (p) {
                var sub = p.subcat || null;
                if (subOrder.indexOf(sub) < 0) subOrder.push(sub);
            });
            subOrder.forEach(function (sub) {
                var group = catItems.filter(function (p) { return (p.subcat || null) === sub; });
                if (!group.length) return;
                if (sub) {
                    html += '<div class="group-subtitle">' + escapeHtml(subcategoryLabel(sub)) + '<span>' + group.length + '</span></div>';
                }
                html += group.map(productRowHtml).join('');
            });
            html += '</div></div>';
        });
        box.innerHTML = html;
    }

    function productRowHtml(p) {
        var img = productImage(p);
        var thumb = img
            ? '<img src="' + escapeHtml(img) + '" alt="" loading="lazy">'
            : escapeHtml(p.icon || '🚪');
        var sub = [p.brand, (p.specs || [])[0]].filter(Boolean).join(' · ');
        if (!sub) sub = categoryLabel(p.category) + (p.subcat ? ' · ' + subcategoryLabel(p.subcat) : '');
        var badgeClass = p.badge === 'Хит' ? ' hit' : '';
        var badge = p.badge ? '<span class="badge' + badgeClass + '">' + escapeHtml(p.badge) + '</span>' : '';
        var featuredBadge = p.featured ? '<span class="badge featured">На главной</span>' : '';
        var priceClass = typeof p.price === 'number' ? '' : ' request';
        return '<div class="product-row">' +
            '<div class="product-thumb">' + thumb + '</div>' +
            '<div class="product-info">' +
                '<div class="product-title-row"><span class="product-title">' + escapeHtml(p.title || '') + '</span>' + badge + featuredBadge + '</div>' +
                '<div class="product-sub">' + escapeHtml(sub) + '</div>' +
            '</div>' +
            '<div class="product-price' + priceClass + '">' + escapeHtml(priceLabel(p.price)) + '</div>' +
            '<div class="row-actions">' +
                '<button type="button" class="icon-btn" data-action="edit-product" data-id="' + escapeHtml(p.id) + '" title="Изменить" aria-label="Изменить ' + escapeHtml(p.title || '') + '">' + icon('edit') + '</button>' +
                '<button type="button" class="icon-btn danger" data-action="delete-product" data-id="' + escapeHtml(p.id) + '" title="Удалить" aria-label="Удалить ' + escapeHtml(p.title || '') + '">' + icon('trash') + '</button>' +
            '</div>' +
        '</div>';
    }

    function openProductModal(productId) {
        var existing = null;
        if (productId !== null && productId !== undefined) {
            existing = state.products.filter(function (p) { return String(p.id) === String(productId); })[0] || null;
        }
        var isEdit = !!existing;
        var p = existing || {
            title: '', brand: '', category: state.productFilter !== 'all' ? state.productFilter : 'entrance',
            subcat: null, price: null, badge: null, specs: [], desc: '', icon: null, image: null, featured: true
        };
        var noPrice = isEdit ? typeof p.price !== 'number' : false;
        var imgUrl = productImage(p);
        var body = imagePickerHtml('product', imgUrl, {
            hint: 'Вертикальное фото двери на светлом фоне. Загрузите JPG или PNG — фото автоматически сожмётся. Рекомендуемый размер: 800 × 1067 px.'
        }) + (
            '<div class="form-grid form-grid-2">' +
            '<label class="field field-wide"><span>Название</span><input type="text" id="pTitle" name="title" required maxlength="160" placeholder="Например: Арктика Роял вуд" value="' + escapeHtml(p.title || '') + '"></label>' +
            '<label class="field"><span>Производитель</span><input type="text" name="brand" maxlength="120" placeholder="SV Doors" value="' + escapeHtml(p.brand || '') + '"></label>' +
            '<label class="field"><span>Раздел</span><select id="pCategory" name="category" required>' +
                CATEGORY_ORDER.map(function (cat) {
                    return '<option value="' + cat + '"' + (p.category === cat ? ' selected' : '') + '>' + escapeHtml(CATEGORY_LABELS[cat]) + '</option>';
                }).join('') +
            '</select></label>' +
            '<label class="field"><span>Подраздел</span><select id="pSubcat" name="subcat"></select></label>' +
            '<label class="field"><span>Плашка</span><select name="badge">' +
                '<option value="">Нет</option>' +
                BADGES.map(function (b) {
                    return '<option value="' + escapeHtml(b) + '"' + (p.badge === b ? ' selected' : '') + '>' + escapeHtml(b) + '</option>';
                }).join('') +
            '</select></label>' +
            '<label class="field"><span>Цена, ₽</span><input type="text" id="pPrice" name="price" inputmode="numeric" placeholder="30000" value="' + (typeof p.price === 'number' ? escapeHtml(String(p.price)) : '') + '"' + (noPrice ? ' disabled' : '') + '></label>' +
            '<label class="field field-check"><span><input type="checkbox" id="pNoPrice" name="noPrice"' + (noPrice ? ' checked' : '') + '> Цена по запросу</span></label>' +
            '<label class="field"><span>Характеристика 1</span><input type="text" name="spec1" maxlength="240" placeholder="Полотно 100 мм" value="' + escapeHtml((p.specs && p.specs[0]) || '') + '"></label>' +
            '<label class="field"><span>Характеристика 2</span><input type="text" name="spec2" maxlength="240" placeholder="Букле коричневый" value="' + escapeHtml((p.specs && p.specs[1]) || '') + '"></label>' +
            '<label class="field"><span>Эмодзи, если нет фото</span><input type="text" name="icon" maxlength="12" placeholder="🚪" value="' + escapeHtml(p.icon || '') + '"></label>' +
            '<label class="field field-check"><span><input type="checkbox" name="featured"' + (p.featured ? ' checked' : '') + '> Показывать в превью на главной</span></label>' +
            '<label class="field field-wide"><span>Описание в карточке</span><textarea name="desc" rows="4" maxlength="6000" placeholder="Замки, уплотнители, размер и другие детали">' + escapeHtml(p.desc || '') + '</textarea></label>' +
            '</div>'
        );

        openEditorModal({
            title: isEdit ? 'Изменить товар' : 'Новый товар',
            eyebrow: 'Каталог',
            subtitle: isEdit ? 'Изменения появятся на сайте после сохранения.' : 'Заполните карточку. Фото и цена помогут клиенту выбрать.',
            bodyHtml: body,
            footerHtml: '<button type="submit" class="btn btn-primary" id="productSave">' + (isEdit ? 'Сохранить изменения' : 'Добавить товар') + '</button>' +
                '<button type="button" class="btn btn-ghost" data-action="close-modal">Отмена</button>',
            onReady: function (form, card) {
                var category = $('#pCategory', card);
                var subcat = $('#pSubcat', card);
                syncProductSubcatsInto(category, subcat, p.subcat || '');
                category.addEventListener('change', function () { syncProductSubcatsInto(category, subcat, ''); });

                var noPriceInput = $('#pNoPrice', card);
                var priceInput = $('#pPrice', card);
                noPriceInput.addEventListener('change', function () {
                    priceInput.disabled = noPriceInput.checked;
                    if (noPriceInput.checked) priceInput.value = '';
                });

                var picker = bindImagePicker(card, {
                    maxW: 900, maxH: 1200, quality: 0.88,
                    placeholder: 'Нажмите, чтобы выбрать фото двери',
                    hint: 'Вертикальное фото на светлом фоне. JPG или PNG, фото уменьшится автоматически. Рекомендуемый размер: 800 × 1067 px.'
                });

                form.addEventListener('submit', function (event) {
                    event.preventDefault();
                    if (!form.reportValidity()) return;
                    var save = $('#productSave', form);
                    runWithButton(save, 'Сохраняю…', function () {
                        return picker.ready().then(function () {
                            var fd = new FormData(form);
                            var title = String(fd.get('title') || '').trim();
                            var bodyData = {
                                title: title,
                                brand: String(fd.get('brand') || '').trim() || null,
                                category: String(fd.get('category') || ''),
                                subcat: String(fd.get('subcat') || '') || null,
                                price: noPriceInput.checked ? null : (String(fd.get('price') || '').replace(/[^\d]/g, '') || null),
                                badge: String(fd.get('badge') || '') || null,
                                specs: [String(fd.get('spec1') || '').trim(), String(fd.get('spec2') || '').trim()].filter(Boolean),
                                desc: String(fd.get('desc') || '').trim(),
                                icon: String(fd.get('icon') || '').trim() || null,
                                featured: fd.get('featured') === 'on'
                            };
                            var upload = picker.getData();
                            if (upload) bodyData.imageData = upload;
                            else if (picker.shouldRemove()) bodyData.removeImage = true;

                            var url = isEdit ? '/api/products/' + existing.id : '/api/products';
                            return api(url, { method: isEdit ? 'PUT' : 'POST', body: bodyData }).then(function (result) {
                                closeModal();
                                toast('Товар «' + ((result.product && result.product.title) || title) + '» сохранён');
                                return reloadAndRender();
                            });
                        });
                    }).catch(function (error) {
                        if (error && error.status === 401) return;
                        toast(error.message || 'Не удалось сохранить товар', 'error');
                    });
                });
            }
        });
    }

    function syncProductSubcatsInto(categorySelect, subcatSelect, selected) {
        if (!categorySelect || !subcatSelect) return;
        var options = PRODUCT_SUBCATS[categorySelect.value] || [['', 'Без подраздела']];
        subcatSelect.innerHTML = options.map(function (item) {
            return '<option value="' + escapeHtml(item[0]) + '"' + (String(selected || '') === item[0] ? ' selected' : '') + '>' +
                escapeHtml(item[1]) + '</option>';
        }).join('');
        if (!options.some(function (item) { return item[0] === selected; })) {
            subcatSelect.value = '';
        }
    }

    /* ------------------------------------------------------------------
       Статьи
       ------------------------------------------------------------------ */

    function renderBlogView() {
        var box = $('#blogList');
        if (!box) return;
        var posts = state.site.blogPosts.slice().sort(function (a, b) {
            return String(b.date || '').localeCompare(String(a.date || ''));
        });
        if (!posts.length) {
            box.innerHTML = emptyState(
                'В блоге пока нет статей',
                'Добавьте первую статью: заголовок, краткое описание и полный текст.',
                '<button type="button" class="btn btn-primary btn-sm" data-action="add-blog">' + icon('plus') + ' Добавить статью</button>'
            );
            return;
        }
        box.innerHTML = posts.map(function (post) {
            var img = post.image ? imageUrl('blog', post.image, post.imageVersion) : '';
            var thumb = img ? '<img src="' + escapeHtml(img) + '" alt="" loading="lazy">' : '📝';
            var status = post.published === false ? 'hidden' : 'published';
            var statusLabel = post.published === false ? 'Скрыта' : 'Опубликована';
            return '<article class="item-card">' +
                '<div class="item-thumb">' + thumb + '</div>' +
                '<div class="item-body">' +
                    '<div class="item-meta"><span class="status-pill ' + status + '">' + statusLabel + '</span><span>' + escapeHtml(formatDateRu(post.date)) + '</span></div>' +
                    '<h3 class="item-title">' + escapeHtml(post.title || '') + '</h3>' +
                    '<p class="item-text">' + escapeHtml(post.excerpt || '') + '</p>' +
                '</div>' +
                '<div class="item-actions">' +
                    '<button type="button" class="icon-btn" data-action="edit-blog" data-id="' + escapeHtml(post.id) + '" title="Изменить" aria-label="Изменить статью">' + icon('edit') + '</button>' +
                    '<button type="button" class="icon-btn danger" data-action="delete-blog" data-id="' + escapeHtml(post.id) + '" title="Удалить" aria-label="Удалить статью">' + icon('trash') + '</button>' +
                '</div>' +
                '</article>';
        }).join('');
    }

    function openBlogModal(postId) {
        var existing = null;
        if (postId !== null && postId !== undefined) {
            existing = state.site.blogPosts.filter(function (p) { return String(p.id) === String(postId); })[0] || null;
        }
        var isEdit = !!existing;
        var post = existing || { title: '', date: todayIso(), excerpt: '', content: '', image: null, published: true };
        var imgUrl = post.image ? imageUrl('blog', post.image, post.imageVersion) : '';
        var body = imagePickerHtml('blog', imgUrl, {
            hint: 'Необязательная обложка. Горизонтальное фото, JPG или PNG. Рекомендуемый размер: 1200 × 900 px.',
            placeholder: 'Нажмите, чтобы выбрать обложку'
        }) + (
            '<div class="form-grid form-grid-2">' +
            '<label class="field field-wide"><span>Заголовок</span><input type="text" name="title" required maxlength="220" placeholder="Например: Как выбрать входную дверь" value="' + escapeHtml(post.title || '') + '"></label>' +
            '<label class="field"><span>Дата</span><input type="date" name="date" required value="' + escapeHtml(post.date || '') + '"></label>' +
            '<label class="field field-check"><span><input type="checkbox" name="published"' + (post.published === false ? '' : ' checked') + '> Опубликована на сайте</span></label>' +
            '<label class="field field-wide"><span>Краткое описание</span><textarea name="excerpt" rows="2" required maxlength="800" placeholder="О чём статья — показывается в карточке">' + escapeHtml(post.excerpt || '') + '</textarea></label>' +
            '<label class="field field-wide"><span>Полный текст статьи</span><textarea name="content" rows="13" maxlength="30000" placeholder="Пишите текст. Пустая строка между абзацами создаст новый абзац.">' + escapeHtml(post.content || '') + '</textarea><small>Абзацы разделяйте пустой строкой.</small></label>' +
            '</div>'
        );

        openEditorModal({
            title: isEdit ? 'Изменить статью' : 'Новая статья',
            eyebrow: 'Блог',
            subtitle: 'Статья появится в разделе «Блог» — и на главной странице в превью.',
            bodyHtml: body,
            wide: true,
            footerHtml: '<button type="submit" class="btn btn-primary" id="blogSave">' + (isEdit ? 'Сохранить статью' : 'Опубликовать статью') + '</button>' +
                '<button type="button" class="btn btn-ghost" data-action="close-modal">Отмена</button>',
            onReady: function (form, card) {
                var picker = bindImagePicker(card, {
                    maxW: 1200, maxH: 900, quality: 0.88,
                    placeholder: 'Нажмите, чтобы выбрать обложку',
                    hint: 'Необязательная обложка. Горизонтальное фото, JPG или PNG. Рекомендуемый размер: 1200 × 900 px.'
                });
                form.addEventListener('submit', function (event) {
                    event.preventDefault();
                    if (!form.reportValidity()) return;
                    var save = $('#blogSave', form);
                    runWithButton(save, 'Сохраняю…', function () {
                        return picker.ready().then(function () {
                            var fd = new FormData(form);
                            var bodyData = {
                                title: String(fd.get('title') || '').trim(),
                                date: String(fd.get('date') || ''),
                                excerpt: String(fd.get('excerpt') || '').trim(),
                                content: String(fd.get('content') || '').trim(),
                                published: fd.get('published') === 'on'
                            };
                            var upload = picker.getData();
                            if (upload) bodyData.imageData = upload;
                            else if (picker.shouldRemove()) bodyData.removeImage = true;
                            return api(isEdit ? '/api/blog/' + existing.id : '/api/blog', {
                                method: isEdit ? 'PUT' : 'POST', body: bodyData
                            }).then(function () {
                                closeModal();
                                toast('Статья сохранена');
                                return reloadAndRender();
                            });
                        });
                    }).catch(function (error) {
                        if (error && error.status === 401) return;
                        toast(error.message || 'Не удалось сохранить статью', 'error');
                    });
                });
            }
        });
    }

    /* ------------------------------------------------------------------
       Отзывы
       ------------------------------------------------------------------ */

    function renderReviewsView() {
        var box = $('#reviewList');
        if (!box) return;
        var reviews = state.site.reviews.slice();
        if (!reviews.length) {
            box.innerHTML = emptyState(
                'Пока нет отзывов',
                'Добавьте первый отзыв — он появится в блоке «Отзывы клиентов» и на отдельной странице.',
                '<button type="button" class="btn btn-primary btn-sm" data-action="add-review">' + icon('plus') + ' Добавить отзыв</button>'
            );
            return;
        }
        var total = reviews.length;
        var average = reviews.reduce(function (sum, review) { return sum + (Number(review.rating) || 5); }, 0) / total;
        var whole = Math.round(average);
        var summary = '<div class="reviews-summary"><span class="stars">' + '★'.repeat(whole) + '☆'.repeat(5 - whole) + '</span>' +
            '<strong>' + average.toFixed(1) + ' из 5</strong><span>· ' + total + ' ' + plural(total, ['отзыв', 'отзыва', 'отзывов']) + '</span></div>';
        box.innerHTML = summary + reviews.map(function (review) {
            var rating = Math.max(1, Math.min(5, Number(review.rating) || 5));
            var status = review.published === false ? 'hidden' : 'published';
            var statusLabel = review.published === false ? 'Скрыт' : 'Опубликован';
            var name = String(review.name || 'Гость').trim();
            return '<article class="review-card">' +
                '<div class="review-avatar">' + escapeHtml(name.charAt(0).toUpperCase()) + '</div>' +
                '<div class="review-body">' +
                    '<div class="review-head"><strong>' + escapeHtml(review.name || '') + '</strong><span class="status-pill ' + status + '">' + statusLabel + '</span><span class="review-date">' + escapeHtml(review.date || '') + '</span></div>' +
                    '<div class="review-stars">' + '★'.repeat(rating) + '☆'.repeat(5 - rating) + '</div>' +
                    '<p class="review-text">' + escapeHtml(review.text || '') + '</p>' +
                '</div>' +
                '<div class="item-actions">' +
                    '<button type="button" class="icon-btn" data-action="edit-review" data-id="' + escapeHtml(review.id) + '" title="Изменить" aria-label="Изменить отзыв">' + icon('edit') + '</button>' +
                    '<button type="button" class="icon-btn danger" data-action="delete-review" data-id="' + escapeHtml(review.id) + '" title="Удалить" aria-label="Удалить отзыв">' + icon('trash') + '</button>' +
                '</div>' +
                '</article>';
        }).join('');
    }

    function openReviewModal(reviewId) {
        var existing = null;
        if (reviewId !== null && reviewId !== undefined) {
            existing = state.site.reviews.filter(function (r) { return String(r.id) === String(reviewId); })[0] || null;
        }
        var isEdit = !!existing;
        var review = existing || { name: '', date: todayRu(), rating: 5, text: '', published: true };
        var body = '<div class="form-grid form-grid-2">' +
            '<label class="field"><span>Имя клиента</span><input type="text" name="name" required maxlength="120" placeholder="Например: Ольга" value="' + escapeHtml(review.name || '') + '"></label>' +
            '<label class="field"><span>Дата</span><input type="text" name="date" maxlength="80" placeholder="12 сентября 2026" value="' + escapeHtml(review.date || '') + '"></label>' +
            '<label class="field"><span>Оценка</span><select name="rating">' +
                [5, 4, 3, 2, 1].map(function (n) {
                    return '<option value="' + n + '"' + (Number(review.rating) === n ? ' selected' : '') + '>' + n + ' — ' + (n === 5 ? 'отлично' : n === 4 ? 'хорошо' : n === 3 ? 'нормально' : n === 2 ? 'плохо' : 'очень плохо') + '</option>';
                }).join('') +
            '</select></label>' +
            '<label class="field field-check"><span><input type="checkbox" name="published"' + (review.published === false ? '' : ' checked') + '> Опубликован на сайте</span></label>' +
            '<label class="field field-wide"><span>Текст отзыва</span><textarea name="text" rows="7" required maxlength="6000" placeholder="Что понравилось клиенту">' + escapeHtml(review.text || '') + '</textarea></label>' +
            '</div>';

        openEditorModal({
            title: isEdit ? 'Изменить отзыв' : 'Новый отзыв',
            eyebrow: 'Отзывы',
            subtitle: 'Отзыв сразу участвует в средней оценке на сайте.',
            bodyHtml: body,
            footerHtml: '<button type="submit" class="btn btn-primary" id="reviewSave">' + (isEdit ? 'Сохранить отзыв' : 'Добавить отзыв') + '</button>' +
                '<button type="button" class="btn btn-ghost" data-action="close-modal">Отмена</button>',
            onReady: function (form) {
                form.addEventListener('submit', function (event) {
                    event.preventDefault();
                    if (!form.reportValidity()) return;
                    var save = $('#reviewSave', form);
                    runWithButton(save, 'Сохраняю…', function () {
                        var fd = new FormData(form);
                        var bodyData = {
                            name: String(fd.get('name') || '').trim(),
                            date: String(fd.get('date') || '').trim(),
                            rating: Number(fd.get('rating')) || 5,
                            text: String(fd.get('text') || '').trim(),
                            published: fd.get('published') === 'on'
                        };
                        return api(isEdit ? '/api/reviews/' + existing.id : '/api/reviews', {
                            method: isEdit ? 'PUT' : 'POST', body: bodyData
                        }).then(function () {
                            closeModal();
                            toast('Отзыв сохранён');
                            return reloadAndRender();
                        });
                    }).catch(function (error) {
                        if (error && error.status === 401) return;
                        toast(error.message || 'Не удалось сохранить отзыв', 'error');
                    });
                });
            }
        });
    }

    /* ------------------------------------------------------------------
       Баннеры
       ------------------------------------------------------------------ */

    function renderSlidesView() {
        var box = $('#slideList');
        if (!box) return;
        var slides = state.site.slides;
        if (!slides.length) {
            box.innerHTML = emptyState(
                'Баннеров пока нет',
                'Загрузите первый баннер для главного слайдера. Рекомендуемый размер: 1800 × 960 px.',
                '<button type="button" class="btn btn-primary btn-sm" data-action="add-slide">' + icon('plus') + ' Добавить баннер</button>'
            );
            return;
        }
        box.innerHTML = slides.map(function (slide, index) {
            var img = imageUrl('slider', slide.image, slide.imageVersion);
            var status = slide.published === false ? 'hidden' : 'published';
            var statusLabel = slide.published === false ? 'Скрыт' : 'Показан';
            return '<article class="slide-card">' +
                '<div class="slide-preview"><img src="' + escapeHtml(img) + '" alt="' + escapeHtml(slide.alt || '') + '" loading="lazy"><span class="slide-number">' + (index + 1) + '</span></div>' +
                '<div class="slide-info">' +
                    '<h3>' + escapeHtml(slide.alt || 'Без описания') + '</h3>' +
                    '<p class="slide-caption">' + escapeHtml(slide.caption || 'Без подписи поверх баннера') + '</p>' +
                    '<div class="slide-meta"><span class="status-pill ' + status + '">' + statusLabel + '</span><span>' + escapeHtml(SLIDE_POSITION_LABELS[slide.position] || SLIDE_POSITION_LABELS.center) + '</span>' + (slide.mobile ? '<span>· адаптация под телефон</span>' : '') + '</div>' +
                '</div>' +
                '<div class="slide-actions">' +
                    '<div class="order-actions">' +
                        '<button type="button" class="icon-btn" data-action="slide-move" data-direction="up" data-id="' + escapeHtml(slide.id) + '"' + (index === 0 ? ' disabled' : '') + ' title="Поднять выше" aria-label="Поднять баннер выше">' + icon('arrow-up') + '</button>' +
                        '<button type="button" class="icon-btn" data-action="slide-move" data-direction="down" data-id="' + escapeHtml(slide.id) + '"' + (index === slides.length - 1 ? ' disabled' : '') + ' title="Опустить ниже" aria-label="Опустить баннер ниже">' + icon('arrow-down') + '</button>' +
                    '</div>' +
                    '<div class="item-actions">' +
                        '<button type="button" class="icon-btn" data-action="edit-slide" data-id="' + escapeHtml(slide.id) + '" title="Изменить" aria-label="Изменить баннер">' + icon('edit') + '</button>' +
                        '<button type="button" class="icon-btn danger" data-action="delete-slide" data-id="' + escapeHtml(slide.id) + '" title="Удалить" aria-label="Удалить баннер">' + icon('trash') + '</button>' +
                    '</div>' +
                '</div>' +
            '</article>';
        }).join('');
    }

    function openSlideModal(slideId) {
        var existing = null;
        if (slideId !== null && slideId !== undefined) {
            existing = state.site.slides.filter(function (s) { return String(s.id) === String(slideId); })[0] || null;
        }
        var isEdit = !!existing;
        var slide = existing || {
            alt: '', caption: '', image: null, imageVersion: null, position: 'center', mobile: false, published: true
        };
        var imgUrl = slide.image ? imageUrl('slider', slide.image, slide.imageVersion) : '';
        var body = imagePickerHtml('slide', imgUrl, {
            hint: 'Горизонтальный баннер 16:9. JPG или PNG, до 1800 × 1000 px после сжатия.',
            placeholder: 'Нажмите, чтобы выбрать баннер 16:9',
            allowRemove: false
        }) +
            '<div class="form-grid form-grid-2">' +
            '<label class="field field-wide"><span>Описание для поиска и доступности</span><input type="text" name="alt" required maxlength="300" placeholder="Например: Входная дверь с терморазрывом" value="' + escapeHtml(slide.alt || '') + '"></label>' +
            '<label class="field field-wide"><span>Подпись поверх баннера</span><input type="text" name="caption" maxlength="300" placeholder="Оставьте пустым, если подпись уже на картинке" value="' + escapeHtml(slide.caption || '') + '"></label>' +
            '<label class="field"><span>Кадрирование</span><select name="position">' +
                Object.keys(SLIDE_POSITION_LABELS).map(function (key) {
                    return '<option value="' + key + '"' + ((slide.position || 'center') === key ? ' selected' : '') + '>' + escapeHtml(SLIDE_POSITION_LABELS[key]) + '</option>';
                }).join('') +
            '</select></label>' +
            '<label class="field field-check"><span><input type="checkbox" name="mobile"' + (slide.mobile ? ' checked' : '') + '> Отдельное кадрирование для телефона</span></label>' +
            '<label class="field field-check"><span><input type="checkbox" name="published"' + (slide.published === false ? '' : ' checked') + '> Показывать на сайте</span></label>' +
            '</div>';

        openEditorModal({
            title: isEdit ? 'Изменить баннер' : 'Новый баннер',
            eyebrow: 'Главная страница',
            subtitle: 'Баннеры показываются на главной странице в слайдере.',
            bodyHtml: body,
            wide: true,
            footerHtml: '<button type="submit" class="btn btn-primary" id="slideSave">' + (isEdit ? 'Сохранить баннер' : 'Добавить баннер') + '</button>' +
                '<button type="button" class="btn btn-ghost" data-action="close-modal">Отмена</button>',
            onReady: function (form, card) {
                var picker = bindImagePicker(card, {
                    maxW: 1800, maxH: 1000, quality: 0.86,
                    placeholder: 'Нажмите, чтобы выбрать баннер 16:9',
                    hint: 'Горизонтальный баннер 16:9. JPG или PNG, до 1800 × 1000 px после сжатия.',
                    allowRemove: false
                });
                form.addEventListener('submit', function (event) {
                    event.preventDefault();
                    if (!form.reportValidity()) return;
                    var save = $('#slideSave', form);
                    runWithButton(save, 'Сохраняю…', function () {
                        return picker.ready().then(function () {
                            var fd = new FormData(form);
                            var upload = picker.getData();
                            if (!isEdit && !upload) {
                                toast('Загрузите картинку баннера', 'error');
                                return;
                            }
                            var bodyData = {
                                alt: String(fd.get('alt') || '').trim(),
                                caption: String(fd.get('caption') || '').trim(),
                                position: String(fd.get('position') || 'center'),
                                mobile: fd.get('mobile') === 'on',
                                published: fd.get('published') === 'on'
                            };
                            if (upload) bodyData.imageData = upload;
                            return api(isEdit ? '/api/slides/' + existing.id : '/api/slides', {
                                method: isEdit ? 'PUT' : 'POST', body: bodyData
                            }).then(function () {
                                closeModal();
                                toast('Баннер сохранён');
                                return reloadAndRender();
                            });
                        });
                    }).catch(function (error) {
                        if (error && error.status === 401) return;
                        toast(error.message || 'Не удалось сохранить баннер', 'error');
                    });
                });
            }
        });
    }

    function moveSlide(id, direction) {
        var slides = state.site.slides.slice();
        var index = slides.findIndex(function (slide) { return String(slide.id) === String(id); });
        var target = index + (direction === 'up' ? -1 : 1);
        if (index < 0 || target < 0 || target >= slides.length) return Promise.resolve();
        var temp = slides[index];
        slides[index] = slides[target];
        slides[target] = temp;
        return api('/api/slides/reorder', {
            method: 'POST',
            body: { ids: slides.map(function (slide) { return slide.id; }) }
        }).then(function () {
            toast('Порядок баннеров сохранён');
            return reloadAndRender();
        }).catch(function (error) {
            if (error && error.status === 401) return;
            toast(error.message || 'Не удалось изменить порядок', 'error');
            return reloadAndRender().catch(function () {});
        });
    }

    /* ------------------------------------------------------------------
       Заявки
       ------------------------------------------------------------------ */

    function renderLeadsView() {
        var filterBox = $('#leadFilters');
        if (filterBox) {
            var counts = { all: state.leads.length, new: 0, progress: 0, done: 0 };
            state.leads.forEach(function (lead) {
                var status = lead.status || 'new';
                if (counts[status] === undefined) counts[status] = 0;
                counts[status] += 1;
            });
            var filters = [['all', 'Все', counts.all], ['new', 'Новые', counts.new], ['progress', 'В работе', counts.progress], ['done', 'Выполнены', counts.done]];
            filterBox.innerHTML = filters.map(function (item) {
                return '<button type="button" class="chip' + (state.leadFilter === item[0] ? ' active' : '') +
                    '" data-action="lead-filter" data-filter="' + item[0] + '">' +
                    escapeHtml(item[1]) + ' <em>' + escapeHtml(String(item[2])) + '</em></button>';
            }).join('');
        }

        var box = $('#leadList');
        if (!box) return;
        var leads = state.leads.slice().sort(compareLeads).filter(function (lead) {
            return state.leadFilter === 'all' || (lead.status || 'new') === state.leadFilter;
        });
        if (!leads.length) {
            if (!state.leads.length) {
                box.innerHTML = emptyState('Заявок пока нет', 'Они появятся здесь после отправки формы на сайте, открытом через эту админку.');
            } else {
                box.innerHTML = emptyState('Нет заявок с таким статусом', 'Выберите другой фильтр.');
            }
            return;
        }
        box.innerHTML = leads.map(function (lead) {
            var data = lead.data || {};
            var status = lead.status || 'new';
            var type = LEAD_TYPE_LABELS[lead.type] || lead.type || 'Заявка';
            var phone = data.phone || '';
            var details = [];
            if (data.address) details.push(detailHtml('Адрес', data.address, false));
            if (data.doorType) details.push(detailHtml('Тип дверей', DOOR_TYPE_LABELS[data.doorType] || data.doorType, false));
            if (lead.productTitle) details.push(detailHtml('Товар', lead.productTitle, false));
            if (data.comment) details.push(detailHtml('Комментарий', data.comment, true));

            return '<article class="lead-card">' +
                '<div class="lead-head">' +
                    '<div class="lead-head-main"><span class="status-pill ' + escapeHtml(status) + '">' + escapeHtml(LEAD_STATUS_LABELS[status] || 'Новая') + '</span><span class="lead-type">' + escapeHtml(type) + '</span><span class="lead-date">' + escapeHtml(lead.date || '') + '</span></div>' +
                    '<div class="lead-head-actions">' +
                        '<select data-lead-status data-id="' + escapeHtml(lead.id) + '" aria-label="Статус заявки">' +
                            ['new', 'progress', 'done'].map(function (key) {
                                return '<option value="' + key + '"' + (status === key ? ' selected' : '') + '>' + LEAD_STATUS_LABELS[key] + '</option>';
                            }).join('') +
                        '</select>' +
                        '<button type="button" class="icon-btn danger" data-action="delete-lead" data-id="' + escapeHtml(lead.id) + '" title="Удалить заявку" aria-label="Удалить заявку">' + icon('trash') + '</button>' +
                    '</div>' +
                '</div>' +
                '<div class="lead-person">' +
                    '<span class="lead-name">' + escapeHtml(data.name || 'Без имени') + '</span>' +
                    (phone ? '<a class="lead-phone" href="' + escapeHtml(phoneLink(phone)) + '">' + escapeHtml(phone) + '</a>' : '') +
                '</div>' +
                (details.length ? '<div class="lead-details">' + details.join('') + '</div>' : '') +
                '<div class="lead-foot">' +
                    (phone ? '<a class="call-btn" href="' + escapeHtml(phoneLink(phone)) + '">' + icon('phone') + ' Позвонить</a>' : '<span class="hint">Телефон не указан</span>') +
                    (lead.createdAt ? '<span class="hint">Создана ' + escapeHtml(formatDateTime(lead.createdAt)) + '</span>' : '') +
                '</div>' +
            '</article>';
        }).join('');
    }

    function detailHtml(label, value, wide) {
        return '<div class="lead-detail' + (wide ? ' wide' : '') + '"><small>' + escapeHtml(label) + '</small><span>' + escapeHtml(value) + '</span></div>';
    }

    function updateLeadStatus(id, status) {
        var lead = state.leads.filter(function (lead) { return String(lead.id) === String(id); })[0];
        if (!lead) return Promise.resolve();
        lead.status = status;
        return api('/api/leads/' + id, { method: 'PUT', body: { status: status } }).then(function () {
            renderShell();
            return reloadAndRender();
        }).catch(function (error) {
            if (error && error.status === 401) return;
            toast(error.message || 'Не удалось изменить статус', 'error');
            return reloadAndRender().catch(function () {});
        });
    }

    /* ------------------------------------------------------------------
       Контакты
       ------------------------------------------------------------------ */

    function renderContactsView() {
        var form = $('#contactsForm');
        if (!form) return;
        var settings = state.site.settings || {};
        ['phone', 'phoneNice', 'manager', 'managerDative', 'hours', 'hoursNote', 'city', 'regionNote',
            'tgDirect', 'maxDirect', 'tgChannel', 'maxGroup', 'vkGroup'].forEach(function (name) {
            var field = form.elements.namedItem(name);
            if (field) field.value = settings[name] == null ? '' : String(settings[name]);
        });
    }

    function onContactsSubmit(event) {
        event.preventDefault();
        var form = event.target;
        var button = $('#contactsSubmit');
        runWithButton(button, 'Сохраняю…', function () {
            var data = {};
            ['phone', 'phoneNice', 'manager', 'managerDative', 'hours', 'hoursNote', 'city', 'regionNote',
                'tgDirect', 'maxDirect', 'tgChannel', 'maxGroup', 'vkGroup'].forEach(function (name) {
                var field = form.elements.namedItem(name);
                data[name] = field ? String(field.value || '').trim() : '';
            });
            return api('/api/settings', { method: 'PUT', body: data }).then(function () {
                toast('Контакты сохранены');
                return reloadAndRender();
            });
        }).catch(function (error) {
            if (error && error.status === 401) return;
            toast(error.message || 'Не удалось сохранить контакты', 'error');
        });
    }

    /* ------------------------------------------------------------------
       Публикация, настройки, пароль
       ------------------------------------------------------------------ */

    function renderPublishView() {
        renderPublishSummary($('#publishStatus'), false);
        populateSystemForms();
        updatePublishButtons();
    }

    function populateSystemForms() {
        var github = (state.system && state.system.github) || {};
        var telegram = (state.system && state.system.telegram) || {};
        setValue('#ghOwner', github.owner || '');
        setValue('#ghRepo', github.repo || '');
        setValue('#ghBranch', github.branch || 'main');
        setValue('#ghToken', '');
        setValue('#tgToken', '');
        setValue('#tgChatId', telegram.chatId || '');
        setText('#ghTokenHint', github.tokenSet ? 'Токен уже сохранён. Оставьте поле пустым, чтобы не менять его.' : 'Токен ещё не сохранён');
        setText('#tgTokenHint', telegram.tokenSet ? 'Токен уже сохранён. Оставьте поле пустым, чтобы не менять его.' : 'Токен ещё не сохранён');
    }

    function setValue(selector, value) {
        var el = $(selector);
        if (el) el.value = value == null ? '' : String(value);
    }

    function onGithubSubmit(event) {
        event.preventDefault();
        var form = event.target;
        var button = $('#ghSave');
        runWithButton(button, 'Сохраняю…', function () {
            return saveGithubForm(form).then(function () { toast('Доступ к GitHub сохранён'); });
        }).catch(function (error) {
            if (error && error.status === 401) return;
            toast(error.message || 'Не удалось сохранить доступ', 'error');
        });
    }

    function saveGithubForm(form) {
        var fd = new FormData(form);
        var github = {
            owner: String(fd.get('owner') || '').trim(),
            repo: String(fd.get('repo') || '').trim(),
            branch: String(fd.get('branch') || '').trim() || 'main'
        };
        var token = String(fd.get('token') || '').trim();
        if (token) github.token = token;
        return api('/api/system', { method: 'PUT', body: { github: github } }).then(function () {
            return reloadAndRender();
        });
    }

    function onGithubTest() {
        var button = $('#ghTest');
        var form = $('#githubForm');
        if (!form.reportValidity()) return;
        runWithButton(button, 'Проверяю…', function () {
            return saveGithubForm(form).then(function () {
                return api('/api/system/test-github', { method: 'POST' });
            }).then(function (result) {
                toast('Доступ есть: ' + result.fullName + ', ветка ' + result.branch);
            });
        }).catch(function (error) {
            if (error && error.status === 401) return;
            toast(error.message || 'Не удалось проверить доступ', 'error');
        });
    }

    function onTelegramSubmit(event) {
        event.preventDefault();
        var form = event.target;
        var button = $('#tgSave');
        runWithButton(button, 'Сохраняю…', function () {
            var fd = new FormData(form);
            var telegram = { chatId: String(fd.get('chatId') || '').trim() };
            var token = String(fd.get('botToken') || '').trim();
            if (token) telegram.botToken = token;
            return api('/api/system', { method: 'PUT', body: { telegram: telegram } }).then(function () {
                toast('Настройки уведомлений сохранены');
                return reloadAndRender();
            });
        }).catch(function (error) {
            if (error && error.status === 401) return;
            toast(error.message || 'Не удалось сохранить настройки', 'error');
        });
    }

    function onPasswordSubmit(event) {
        event.preventDefault();
        var form = event.target;
        var fd = new FormData(form);
        var current = String(fd.get('currentPassword') || '');
        var next = String(fd.get('newPassword') || '');
        var repeat = String(fd.get('newPassword2') || '');
        if (next.length < 8) { toast('Новый пароль должен быть не короче 8 символов', 'error'); return; }
        if (next !== repeat) { toast('Новые пароли не совпадают', 'error'); return; }
        var button = $('#passwordSave');
        runWithButton(button, 'Меняю…', function () {
            return api('/api/change-password', { method: 'POST', body: { currentPassword: current, newPassword: next } }).then(function () {
                form.reset();
                toast('Пароль изменён');
            });
        }).catch(function (error) {
            if (error && error.status === 401) return;
            toast(error.message || 'Не удалось сменить пароль', 'error');
        });
    }

    function publishSite() {
        if (!state.publish.tokenSet) {
            toast('Сначала настройте доступ к GitHub в разделе «Публикация»', 'warn');
            return Promise.resolve();
        }
        if (!(Number(state.publish.dirty || 0) > 0)) {
            toast('Все изменения уже на сайте');
            return Promise.resolve();
        }
        publishBusy = true;
        updatePublishButtons();
        return api('/api/publish', { method: 'POST' }).then(function (result) {
            if (result.nothing) toast('На сайте уже последняя версия');
            else toast(result.message || 'Сайт опубликован');
            return reloadAndRender();
        }).catch(function (error) {
            if (error && error.status === 401) return;
            toast(error.message || 'Не удалось опубликовать сайт', 'error');
        }).finally(function () {
            publishBusy = false;
            updatePublishButtons();
        });
    }

    /* ------------------------------------------------------------------
       Действия и события
       ------------------------------------------------------------------ */

    function onClick(event) {
        var actionButton = event.target.closest('[data-action]');
        if (actionButton) {
            if (actionButton.disabled) return;
            var action = actionButton.getAttribute('data-action');
            if (action === 'close-modal') {
                closeModal();
                return;
            }
            event.preventDefault();
            handleAction(actionButton).catch(function (error) {
                if (error && error.status === 401) return;
                toast(error.message || 'Ошибка действия', 'error');
            });
            return;
        }
        var viewButton = event.target.closest('[data-view]');
        if (viewButton && state.inApp) {
            event.preventDefault();
            navigate(viewButton.getAttribute('data-view'));
        }
    }

    function onChange(event) {
        var target = event.target;
        if (target.id === 'mobileNav') {
            navigate(target.value);
            return;
        }
        if (target.getAttribute && target.getAttribute('data-lead-status') !== null) {
            target.disabled = true;
            updateLeadStatus(target.getAttribute('data-id'), target.value);
        }
    }

    function onKeyDown(event) {
        if (event.key === 'Escape') {
            var modal = $('#modalRoot');
            if (modal && !modal.hidden) {
                event.preventDefault();
                closeModal();
            }
        }
    }

    function handleAction(button) {
        var action = button.getAttribute('data-action');
        var id = button.getAttribute('data-id');
        switch (action) {
            case 'logout':
                return logout();
            case 'publish':
                return publishSite();
            case 'product-filter':
                state.productFilter = button.getAttribute('data-filter') || 'all';
                renderProductFilters();
                renderProductList();
                return Promise.resolve();
            case 'lead-filter':
                state.leadFilter = button.getAttribute('data-filter') || 'all';
                renderLeadsView();
                return Promise.resolve();
            case 'add-product':
                if (state.currentView !== 'products') navigate('products');
                openProductModal();
                return Promise.resolve();
            case 'edit-product':
                openProductModal(id);
                return Promise.resolve();
            case 'delete-product':
                return deleteProduct(id);
            case 'add-blog':
                if (state.currentView !== 'blog') navigate('blog');
                openBlogModal();
                return Promise.resolve();
            case 'edit-blog':
                openBlogModal(id);
                return Promise.resolve();
            case 'delete-blog':
                return deleteBlog(id);
            case 'add-review':
                if (state.currentView !== 'reviews') navigate('reviews');
                openReviewModal();
                return Promise.resolve();
            case 'edit-review':
                openReviewModal(id);
                return Promise.resolve();
            case 'delete-review':
                return deleteReview(id);
            case 'add-slide':
                if (state.currentView !== 'slides') navigate('slides');
                openSlideModal();
                return Promise.resolve();
            case 'edit-slide':
                openSlideModal(id);
                return Promise.resolve();
            case 'delete-slide':
                return deleteSlide(id);
            case 'slide-move':
                return moveSlide(id, button.getAttribute('data-direction'));
            case 'delete-lead':
                return deleteLead(id);
            default:
                return Promise.resolve();
        }
    }

    function deleteProduct(id) {
        var product = state.products.filter(function (p) { return String(p.id) === String(id); })[0];
        if (!product) return Promise.resolve();
        return confirmDialog({
            title: 'Удалить товар?',
            text: 'Товар <strong>' + escapeHtml(product.title) + '</strong> исчезнет из каталога. Это действие нельзя отменить.',
            confirmLabel: 'Удалить товар'
        }).then(function (confirmed) {
            if (!confirmed) return;
            return api('/api/products/' + id, { method: 'DELETE' }).then(function () {
                toast('Товар удалён');
                return reloadAndRender();
            });
        });
    }

    function deleteBlog(id) {
        var post = state.site.blogPosts.filter(function (p) { return String(p.id) === String(id); })[0];
        if (!post) return Promise.resolve();
        return confirmDialog({
            title: 'Удалить статью?',
            text: 'Статья <strong>' + escapeHtml(post.title) + '</strong> исчезнет с сайта. Это действие нельзя отменить.',
            confirmLabel: 'Удалить статью'
        }).then(function (confirmed) {
            if (!confirmed) return;
            return api('/api/blog/' + id, { method: 'DELETE' }).then(function () {
                toast('Статья удалена');
                return reloadAndRender();
            });
        });
    }

    function deleteReview(id) {
        var review = state.site.reviews.filter(function (r) { return String(r.id) === String(id); })[0];
        if (!review) return Promise.resolve();
        return confirmDialog({
            title: 'Удалить отзыв?',
            text: 'Отзыв <strong>' + escapeHtml(review.name || 'клиента') + '</strong> исчезнет с сайта. Это действие нельзя отменить.',
            confirmLabel: 'Удалить отзыв'
        }).then(function (confirmed) {
            if (!confirmed) return;
            return api('/api/reviews/' + id, { method: 'DELETE' }).then(function () {
                toast('Отзыв удалён');
                return reloadAndRender();
            });
        });
    }

    function deleteSlide(id) {
        var slide = state.site.slides.filter(function (s) { return String(s.id) === String(id); })[0];
        if (!slide) return Promise.resolve();
        return confirmDialog({
            title: 'Удалить баннер?',
            text: 'Баннер <strong>' + escapeHtml(slide.alt || 'без описания') + '</strong> исчезнет с главной страницы. Это действие нельзя отменить.',
            confirmLabel: 'Удалить баннер'
        }).then(function (confirmed) {
            if (!confirmed) return;
            return api('/api/slides/' + id, { method: 'DELETE' }).then(function () {
                toast('Баннер удалён');
                return reloadAndRender();
            });
        });
    }

    function deleteLead(id) {
        var lead = state.leads.filter(function (l) { return String(l.id) === String(id); })[0];
        if (!lead) return Promise.resolve();
        return confirmDialog({
            title: 'Удалить заявку?',
            text: 'Заявка от <strong>' + escapeHtml((lead.data && lead.data.name) || 'клиента') + '</strong> будет удалена. Это действие нельзя отменить.',
            confirmLabel: 'Удалить заявку'
        }).then(function (confirmed) {
            if (!confirmed) return;
            return api('/api/leads/' + id, { method: 'DELETE' }).then(function () {
                toast('Заявка удалена');
                return reloadAndRender();
            });
        });
    }

    /* ------------------------------------------------------------------
       Модальные окна
       ------------------------------------------------------------------ */

    function openEditorModal(options) {
        modalCloseResolver = null;
        var card = $('#modalCard');
        card.className = 'modal-card' + (options.wide ? ' modal-wide' : '');
        card.innerHTML =
            '<div class="modal-head">' +
                '<div><span class="eyebrow">' + escapeHtml(options.eyebrow || '') + '</span>' +
                '<h2 id="modalTitle">' + escapeHtml(options.title) + '</h2>' +
                (options.subtitle ? '<p>' + escapeHtml(options.subtitle) + '</p>' : '') + '</div>' +
                '<button type="button" class="modal-close" data-action="close-modal" aria-label="Закрыть">' + icon('close') + '</button>' +
            '</div>' +
            '<form id="editorForm" class="modal-form">' +
                '<div class="modal-body">' + options.bodyHtml + '</div>' +
                '<div class="modal-foot">' + options.footerHtml + '</div>' +
            '</form>';

        lastFocusedElement = document.activeElement;
        $('#modalRoot').hidden = false;
        document.body.classList.add('modal-open');

        if (typeof options.onReady === 'function') {
            options.onReady($('#editorForm'), card);
        }
        setTimeout(function () {
            var first = card.querySelector('input:not([type="hidden"]):not([type="file"]):not([disabled]), select, textarea');
            if (first) first.focus();
        }, 50);
    }

    function confirmDialog(options) {
        return new Promise(function (resolve) {
            modalCloseResolver = resolve;
            lastFocusedElement = document.activeElement;
            var card = $('#modalCard');
            card.className = 'modal-card modal-small';
            card.innerHTML =
                '<div class="modal-head">' +
                    '<div><span class="eyebrow">Подтверждение</span><h2 id="modalTitle">' + escapeHtml(options.title) + '</h2></div>' +
                    '<button type="button" class="modal-close" data-action="close-modal" aria-label="Закрыть">' + icon('close') + '</button>' +
                '</div>' +
                '<div class="modal-body"><p class="confirm-text">' + options.text + '</p></div>' +
                '<div class="modal-foot">' +
                    '<button type="button" class="btn btn-ghost" id="confirmCancel">Отмена</button>' +
                    '<button type="button" class="btn btn-danger" id="confirmOk">' + escapeHtml(options.confirmLabel || 'Удалить') + '</button>' +
                '</div>';

            $('#modalRoot').hidden = false;
            document.body.classList.add('modal-open');

            $('#confirmCancel').addEventListener('click', function () { closeModal(false); });
            $('#confirmOk').addEventListener('click', function () { closeModal(true); });
            setTimeout(function () {
                var button = $('#confirmCancel');
                if (button) button.focus();
            }, 40);
        });
    }

    function closeModal(result) {
        var root = $('#modalRoot');
        if (!root || root.hidden) return;
        root.hidden = true;
        document.body.classList.remove('modal-open');
        var resolver = modalCloseResolver;
        modalCloseResolver = null;
        if (resolver) resolver(result === true);
        if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
            try { lastFocusedElement.focus(); } catch (e) {}
        }
        lastFocusedElement = null;
    }

    /* ------------------------------------------------------------------
       Загрузка фотографий
       ------------------------------------------------------------------ */

    function bindImagePicker(root, options) {
        var picker = root.querySelector('[data-image-picker]');
        if (!picker) return null;
        var drop = picker.querySelector('[data-image-drop]');
        var input = picker.querySelector('[data-image-input]');
        var preview = picker.querySelector('[data-image-preview]');
        var removeButton = picker.querySelector('[data-image-remove]');
        var currentUrl = null;
        var uploadedData = null;
        var removed = false;
        var sequence = 0;
        var pending = Promise.resolve();

        var img = preview.querySelector('img');
        if (img) currentUrl = img.getAttribute('src');

        function setPreview(url, busy) {
            if (busy) {
                preview.innerHTML = '<div>Обрабатываю фото…</div>';
                drop.classList.remove('has-image');
            } else if (url) {
                preview.innerHTML = '<img src="' + escapeHtml(url) + '" alt="">';
                drop.classList.add('has-image');
            } else {
                preview.innerHTML = imagePlaceholder(options.placeholder || 'Нажмите, чтобы выбрать фото');
                drop.classList.remove('has-image');
            }
            if (removeButton) removeButton.hidden = !url;
        }

        function processFile(file) {
            if (!file) return;
            if (!String(file.type || '').startsWith('image/')) {
                toast('Выберите изображение (JPG или PNG)', 'error');
                return;
            }
            var ownSequence = ++sequence;
            pending = (function () {
                setPreview(currentUrl, true);
                return resizeImageFile(file, options).then(function (dataUrl) {
                    if (ownSequence !== sequence) return;
                    uploadedData = dataUrl;
                    currentUrl = dataUrl;
                    removed = false;
                    setPreview(dataUrl, false);
                }).catch(function (error) {
                    if (ownSequence !== sequence) return;
                    setPreview(currentUrl, false);
                    toast(error.message || 'Не удалось обработать фото', 'error');
                });
            })();
        }

        input.addEventListener('change', function (event) {
            var file = event.target.files && event.target.files[0];
            processFile(file);
            event.target.value = '';
        });

        ['dragenter', 'dragover'].forEach(function (name) {
            drop.addEventListener(name, function (event) {
                event.preventDefault();
                drop.classList.add('dragging');
            });
        });
        ['dragleave', 'dragend', 'drop'].forEach(function (name) {
            drop.addEventListener(name, function (event) {
                event.preventDefault();
                drop.classList.remove('dragging');
            });
        });
        drop.addEventListener('drop', function (event) {
            var file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
            if (file) processFile(file);
        });

        if (removeButton) {
            removeButton.addEventListener('click', function (event) {
                event.preventDefault();
                sequence += 1;
                uploadedData = null;
                currentUrl = null;
                removed = true;
                setPreview(null, false);
            });
        }

        return {
            ready: function () {
                return pending.catch(function () {});
            },
            getData: function () { return uploadedData; },
            shouldRemove: function () { return removed; }
        };
    }

    function imagePickerHtml(kind, url, options) {
        var wide = kind !== 'product';
        var allowRemove = options.allowRemove !== false;
        return '<div class="photo-picker"><div class="image-picker" data-image-picker>' +
            '<label class="image-drop ' + (wide ? 'wide' : 'portrait') + (url ? ' has-image' : '') + '" data-image-drop>' +
                '<input type="file" accept="image/*" data-image-input>' +
                '<div class="image-preview" data-image-preview>' +
                    (url ? '<img src="' + escapeHtml(url) + '" alt="">' : imagePlaceholder(options.placeholder || 'Нажмите, чтобы выбрать фото')) +
                '</div>' +
            '</label>' +
            '<div class="image-side">' +
                '<p>' + escapeHtml(options.hint || '') + '</p>' +
                (allowRemove ? '<button type="button" class="btn btn-ghost btn-sm" data-image-remove' + (url ? '' : ' hidden') + '>Убрать фото</button>' : '') +
            '</div>' +
        '</div></div>';
    }

    function resizeImageFile(file, options) {
        var maxW = options.maxW || 1200;
        var maxH = options.maxH || 1200;
        var quality = options.quality || 0.88;
        return new Promise(function (resolve, reject) {
            if (!String(file.type || '').startsWith('image/')) {
                reject(new Error('Это не изображение'));
                return;
            }
            if (file.size > 40 * 1024 * 1024) {
                reject(new Error('Файл слишком большой (до 40 МБ)'));
                return;
            }
            var objectUrl = URL.createObjectURL(file);
            var img = new Image();
            img.onload = function () {
                URL.revokeObjectURL(objectUrl);
                var scale = Math.min(1, maxW / img.naturalWidth, maxH / img.naturalHeight);
                var width = Math.max(1, Math.round(img.naturalWidth * scale));
                var height = Math.max(1, Math.round(img.naturalHeight * scale));
                var canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                var ctx = canvas.getContext('2d');
                ctx.fillStyle = '#fff';
                ctx.fillRect(0, 0, width, height);
                try { ctx.imageSmoothingQuality = 'high'; } catch (e) {}
                ctx.drawImage(img, 0, 0, width, height);
                canvas.toBlob(function (blob) {
                    if (!blob) {
                        reject(new Error('Не удалось обработать фото'));
                        return;
                    }
                    var reader = new FileReader();
                    reader.onload = function () { resolve(String(reader.result)); };
                    reader.onerror = function () { reject(new Error('Не удалось прочитать фото')); };
                    reader.readAsDataURL(blob);
                }, 'image/jpeg', quality);
            };
            img.onerror = function () {
                URL.revokeObjectURL(objectUrl);
                reject(new Error('Не удалось открыть изображение. Сохраните его в JPG или PNG.'));
            };
            img.src = objectUrl;
        });
    }

    /* ------------------------------------------------------------------
       Старт
       ------------------------------------------------------------------ */

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
