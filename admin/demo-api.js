/*
 * Демо-бэкенд для GitHub Pages.
 * Перехватывает запросы админки к /api и хранит всё в localStorage браузера.
 * Реальные файлы сайта, GitHub и сервер не затрагиваются.
 */
(function () {
    'use strict';

    var STORAGE_KEY = 'dvernoi_demo_store_v1';
    var originalFetch = window.fetch.bind(window);
    var store = null;
    var ensured = null;

    function jsonResponse(status, payload) {
        return new Response(JSON.stringify(payload), {
            status: status,
            headers: { 'Content-Type': 'application/json; charset=utf-8' }
        });
    }

    function errorResponse(status, message) {
        return jsonResponse(status, { ok: false, error: message });
    }

    function sampleLeads() {
        var now = Date.now();
        return [
            {
                id: 1,
                type: 'measure',
                productId: null,
                productTitle: null,
                data: {
                    name: 'Демо-клиент',
                    phone: '+7 (900) 000-00-00',
                    address: 'Краснодар, улица Примерная, 1',
                    doorType: 'entrance',
                    comment: 'Пример заявки: её можно перевести в работу или удалить.'
                },
                date: '14 декабря 2026, 12:00',
                status: 'new',
                createdAt: new Date(now - 3600000).toISOString()
            },
            {
                id: 2,
                type: 'order',
                productId: 1,
                productTitle: 'Арктика Роял вуд',
                data: {
                    name: 'Тестовый покупатель',
                    phone: '+7 (900) 111-22-33',
                    comment: 'Интересует дверь с установкой.'
                },
                date: '14 декабря 2026, 11:30',
                status: 'progress',
                createdAt: new Date(now - 7200000).toISOString()
            }
        ];
    }

    function nextId(items) {
        var maximum = 0;
        (items || []).forEach(function (item) {
            var value = Number(item && item.id);
            if (!isNaN(value) && value > maximum) maximum = value;
        });
        return maximum + 1;
    }

    function persist() {
        try {
            if (store) localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
        } catch (e) {
            throw new Error('Демо-хранилище заполнено. Нажмите «Сбросить демо» и попробуйте снова.');
        }
    }

    function loadInitialStore() {
        return Promise.all([
            originalFetch(new URL('../data/products.json', location.href).href, { cache: 'no-store' })
                .then(function (response) {
                    if (!response.ok) throw new Error('Не удалось загрузить каталог');
                    return response.json();
                }),
            originalFetch(new URL('../data/site.json', location.href).href, { cache: 'no-store' })
                .then(function (response) {
                    if (!response.ok) throw new Error('Не удалось загрузить настройки сайта');
                    return response.json();
                })
        ]).then(function (result) {
            return {
                version: 1,
                products: Array.isArray(result[0]) ? result[0] : [],
                site: result[1] || {},
                leads: sampleLeads()
            };
        }).catch(function () {
            return {
                version: 1,
                products: [],
                site: { settings: {}, slides: [], blogPosts: [], reviews: [] },
                leads: sampleLeads()
            };
        });
    }

    function ensureStore() {
        if (!ensured) {
            ensured = Promise.resolve().then(function () {
                try {
                    var raw = localStorage.getItem(STORAGE_KEY);
                    if (raw) {
                        var saved = JSON.parse(raw);
                        if (saved && saved.version === 1 && Array.isArray(saved.products) && saved.site) {
                            store = saved;
                            if (!Array.isArray(store.leads)) store.leads = sampleLeads();
                            return store;
                        }
                    }
                } catch (e) {}
                return loadInitialStore().then(function (fresh) {
                    store = fresh;
                    try { persist(); } catch (e) {}
                    return store;
                });
            });
        }
        return ensured;
    }

    function parseBody(init) {
        if (!init || !init.body) return {};
        if (typeof init.body === 'string') {
            try { return JSON.parse(init.body); } catch (e) { return null; }
        }
        return {};
    }

    function productPayload(body, existing) {
        var item = existing ? Object.assign({}, existing, body) : Object.assign({}, body);
        delete item.imageData;
        delete item.removeImage;
        if (body.imageData) {
            item.image = body.imageData;
            delete item.imageVersion;
        } else if (body.removeImage) {
            delete item.image;
            delete item.imageVersion;
        } else if (existing) {
            if (existing.image) item.image = existing.image;
            else delete item.image;
            if (existing.imageVersion) item.imageVersion = existing.imageVersion;
            else delete item.imageVersion;
        }
        return item;
    }

    function saveProduct(id, body) {
        var items = store.products;
        var index = -1;
        if (id !== null) {
            index = items.findIndex(function (item) { return String(item.id) === String(id); });
            if (index < 0) return { status: 404, error: 'Товар не найден' };
        }
        var item = productPayload(body, index >= 0 ? items[index] : null);
        if (index >= 0) {
            item.id = items[index].id;
            items[index] = item;
        } else {
            item.id = nextId(items);
            if (!item.image) delete item.image;
            items.push(item);
        }
        persist();
        return { status: index >= 0 ? 200 : 201, data: { ok: true, product: item } };
    }

    function saveBlogPost(id, body) {
        var items = store.site.blogPosts || (store.site.blogPosts = []);
        var index = -1;
        if (id !== null) {
            index = items.findIndex(function (item) { return String(item.id) === String(id); });
            if (index < 0) return { status: 404, error: 'Статья не найдена' };
        }
        var existing = index >= 0 ? items[index] : null;
        var item = existing ? Object.assign({}, existing, body) : Object.assign({}, body);
        delete item.imageData;
        delete item.removeImage;
        if (body.imageData) {
            item.image = body.imageData;
            delete item.imageVersion;
        } else if (body.removeImage) {
            delete item.image;
            delete item.imageVersion;
        } else if (existing) {
            if (existing.image) item.image = existing.image;
            else delete item.image;
            if (existing.imageVersion) item.imageVersion = existing.imageVersion;
            else delete item.imageVersion;
        }
        if (index >= 0) {
            item.id = existing.id;
            items[index] = item;
        } else {
            item.id = nextId(items);
            if (!item.image) delete item.image;
            items.push(item);
        }
        persist();
        return { status: index >= 0 ? 200 : 201, data: { ok: true, post: item } };
    }

    function saveReview(id, body) {
        var items = store.site.reviews || (store.site.reviews = []);
        if (id === null) {
            var created = Object.assign({}, body);
            created.id = nextId(items);
            items.unshift(created);
            persist();
            return { status: 201, data: { ok: true, review: created } };
        }
        var index = items.findIndex(function (item) { return String(item.id) === String(id); });
        if (index < 0) return { status: 404, error: 'Отзыв не найден' };
        var updated = Object.assign({}, items[index], body);
        updated.id = items[index].id;
        items[index] = updated;
        persist();
        return { status: 200, data: { ok: true, review: updated } };
    }

    function saveSlide(id, body) {
        var items = store.site.slides || (store.site.slides = []);
        var index = -1;
        if (id !== null) {
            index = items.findIndex(function (item) { return String(item.id) === String(id); });
            if (index < 0) return { status: 404, error: 'Баннер не найден' };
        }
        var existing = index >= 0 ? items[index] : null;
        if (!body.imageData && !(existing && existing.image)) {
            return { status: 400, error: 'Загрузите изображение баннера' };
        }
        var item = existing ? Object.assign({}, existing, body) : Object.assign({}, body);
        if (body.imageData) item.image = body.imageData;
        delete item.imageData;
        delete item.removeImage;
        if (!item.image) return { status: 400, error: 'Загрузите изображение баннера' };
        if (index >= 0) {
            item.id = existing.id;
            items[index] = item;
        } else {
            item.id = nextId(items);
            items.push(item);
        }
        persist();
        return { status: index >= 0 ? 200 : 201, data: { ok: true, slide: item } };
    }

    function pathOnly(input) {
        try {
            if (typeof input === 'string') return new URL(input, location.href).pathname;
            if (input && input.url) return new URL(input.url, location.href).pathname;
        } catch (e) {}
        return '';
    }

    function handleApi(path, init) {
        var method = String((init && init.method) || 'GET').toUpperCase();
        var body = parseBody(init);
        if (body === null) return Promise.resolve(errorResponse(400, 'Некорректный JSON в запросе'));
        path = path.replace(/\/+$/, '');

        try {
            if (path === '/api/session' && method === 'GET') {
                return Promise.resolve(jsonResponse(200, {
                    ok: true, initialized: true, authenticated: true, username: 'Демо-менеджер'
                }));
            }
            if (path === '/api/setup' && method === 'POST') {
                return Promise.resolve(jsonResponse(201, { ok: true, username: body.username || 'manager' }));
            }
            if (path === '/api/login' && method === 'POST') {
                if (!body.username || !body.password) {
                    return Promise.resolve(errorResponse(400, 'Введите логин и пароль'));
                }
                return Promise.resolve(jsonResponse(200, { ok: true, username: body.username }));
            }
            if (path === '/api/logout' && method === 'POST') {
                return Promise.resolve(jsonResponse(200, { ok: true }));
            }
            if (path === '/api/content' && method === 'GET') {
                return Promise.resolve(jsonResponse(200, {
                    ok: true, products: store.products, site: store.site
                }));
            }
            if (path === '/api/leads' && method === 'GET') {
                return Promise.resolve(jsonResponse(200, { ok: true, leads: store.leads || [] }));
            }
            if (path === '/api/system' && method === 'GET') {
                return Promise.resolve(jsonResponse(200, {
                    ok: true,
                    username: 'Демо-менеджер',
                    github: { owner: 'demo', repo: 'demo', branch: 'main', tokenSet: false },
                    telegram: { chatId: '', tokenSet: false }
                }));
            }
            if (path === '/api/system' && method === 'PUT') {
                return Promise.resolve(jsonResponse(200, { ok: true }));
            }
            if (path === '/api/system/test-github' && method === 'POST') {
                return Promise.resolve(jsonResponse(200, { ok: true, fullName: 'demo/demo', branch: 'main' }));
            }
            if (path === '/api/publish/status' && method === 'GET') {
                return Promise.resolve(jsonResponse(200, {
                    ok: true, tokenSet: false, owner: 'demo', repo: 'demo', branch: 'main',
                    filesTotal: 0, dirty: 0, changed: 0, deleted: 0, lastPublish: null, lastCommit: null
                }));
            }
            if (path === '/api/publish' && method === 'POST') {
                return Promise.resolve(jsonResponse(200, {
                    ok: true, nothing: true, message: 'В демо-версии публикация отключена.'
                }));
            }
            if (path === '/api/change-password' && method === 'POST') {
                return Promise.resolve(jsonResponse(200, { ok: true }));
            }
            if (path === '/api/settings' && method === 'PUT') {
                store.site.settings = body;
                persist();
                return Promise.resolve(jsonResponse(200, { ok: true }));
            }

            if (path === '/api/products' && method === 'POST') {
                var createdProduct = saveProduct(null, body);
                return Promise.resolve(createdProduct.error
                    ? errorResponse(createdProduct.status, createdProduct.error)
                    : jsonResponse(createdProduct.status, createdProduct.data));
            }
            var productMatch = /^\/api\/products\/(-?\d+)$/.exec(path);
            if (productMatch) {
                var productId = productMatch[1];
                if (method === 'PUT') {
                    var updatedProduct = saveProduct(productId, body);
                    return Promise.resolve(updatedProduct.error
                        ? errorResponse(updatedProduct.status, updatedProduct.error)
                        : jsonResponse(updatedProduct.status, updatedProduct.data));
                }
                if (method === 'DELETE') {
                    var productCount = store.products.length;
                    store.products = store.products.filter(function (item) { return String(item.id) !== productId; });
                    if (store.products.length === productCount) return Promise.resolve(errorResponse(404, 'Товар не найден'));
                    persist();
                    return Promise.resolve(jsonResponse(200, { ok: true }));
                }
            }

            if (path === '/api/blog' && method === 'POST') {
                var createdPost = saveBlogPost(null, body);
                return Promise.resolve(createdPost.error
                    ? errorResponse(createdPost.status, createdPost.error)
                    : jsonResponse(createdPost.status, createdPost.data));
            }
            var blogMatch = /^\/api\/blog\/(-?\d+)$/.exec(path);
            if (blogMatch) {
                var postId = blogMatch[1];
                if (method === 'PUT') {
                    var updatedPost = saveBlogPost(postId, body);
                    return Promise.resolve(updatedPost.error
                        ? errorResponse(updatedPost.status, updatedPost.error)
                        : jsonResponse(updatedPost.status, updatedPost.data));
                }
                if (method === 'DELETE') {
                    var posts = store.site.blogPosts || [];
                    var remainingPosts = posts.filter(function (item) { return String(item.id) !== postId; });
                    if (remainingPosts.length === posts.length) return Promise.resolve(errorResponse(404, 'Статья не найдена'));
                    store.site.blogPosts = remainingPosts;
                    persist();
                    return Promise.resolve(jsonResponse(200, { ok: true }));
                }
            }

            if (path === '/api/reviews' && method === 'POST') {
                var createdReview = saveReview(null, body);
                return Promise.resolve(jsonResponse(createdReview.status, createdReview.data));
            }
            var reviewMatch = /^\/api\/reviews\/(-?\d+)$/.exec(path);
            if (reviewMatch) {
                var reviewId = reviewMatch[1];
                if (method === 'PUT') {
                    var updatedReview = saveReview(reviewId, body);
                    return Promise.resolve(updatedReview.error
                        ? errorResponse(updatedReview.status, updatedReview.error)
                        : jsonResponse(updatedReview.status, updatedReview.data));
                }
                if (method === 'DELETE') {
                    var reviews = store.site.reviews || [];
                    var remainingReviews = reviews.filter(function (item) { return String(item.id) !== reviewId; });
                    if (remainingReviews.length === reviews.length) return Promise.resolve(errorResponse(404, 'Отзыв не найден'));
                    store.site.reviews = remainingReviews;
                    persist();
                    return Promise.resolve(jsonResponse(200, { ok: true }));
                }
            }

            if (path === '/api/slides' && method === 'POST') {
                var createdSlide = saveSlide(null, body);
                return Promise.resolve(createdSlide.error
                    ? errorResponse(createdSlide.status, createdSlide.error)
                    : jsonResponse(createdSlide.status, createdSlide.data));
            }
            if (path === '/api/slides/reorder' && method === 'POST') {
                var ids = Array.isArray(body.ids) ? body.ids.map(String) : [];
                var currentSlides = store.site.slides || [];
                if (ids.length !== currentSlides.length) return Promise.resolve(errorResponse(400, 'Некорректный порядок слайдов'));
                var ordered = ids.map(function (id) {
                    return currentSlides.find(function (slide) { return String(slide.id) === String(id); });
                });
                if (ordered.some(function (slide) { return !slide; })) return Promise.resolve(errorResponse(400, 'Некорректный порядок слайдов'));
                store.site.slides = ordered;
                persist();
                return Promise.resolve(jsonResponse(200, { ok: true }));
            }
            var slideMatch = /^\/api\/slides\/(-?\d+)$/.exec(path);
            if (slideMatch) {
                var slideId = slideMatch[1];
                if (method === 'PUT') {
                    var updatedSlide = saveSlide(slideId, body);
                    return Promise.resolve(updatedSlide.error
                        ? errorResponse(updatedSlide.status, updatedSlide.error)
                        : jsonResponse(updatedSlide.status, updatedSlide.data));
                }
                if (method === 'DELETE') {
                    var slides = store.site.slides || [];
                    var remainingSlides = slides.filter(function (item) { return String(item.id) !== slideId; });
                    if (remainingSlides.length === slides.length) return Promise.resolve(errorResponse(404, 'Баннер не найден'));
                    store.site.slides = remainingSlides;
                    persist();
                    return Promise.resolve(jsonResponse(200, { ok: true }));
                }
            }

            var leadMatch = /^\/api\/leads\/(-?\d+)$/.exec(path);
            if (leadMatch) {
                var leadId = leadMatch[1];
                if (method === 'PUT') {
                    var lead = (store.leads || []).find(function (item) { return String(item.id) === String(leadId); });
                    if (!lead) return Promise.resolve(errorResponse(404, 'Заявка не найдена'));
                    lead.status = body.status || lead.status;
                    persist();
                    return Promise.resolve(jsonResponse(200, { ok: true }));
                }
                if (method === 'DELETE') {
                    var leads = store.leads || [];
                    var remainingLeads = leads.filter(function (item) { return String(item.id) !== String(leadId); });
                    if (remainingLeads.length === leads.length) return Promise.resolve(errorResponse(404, 'Заявка не найдена'));
                    store.leads = remainingLeads;
                    persist();
                    return Promise.resolve(jsonResponse(200, { ok: true }));
                }
            }

            if (path === '/api/products' && method === 'GET') {
                return Promise.resolve(jsonResponse(200, { ok: true, products: store.products }));
            }
            if (path === '/api/public/lead' && method === 'POST') {
                var leadType = String(body.type || 'measure');
                var newLead = {
                    id: nextId(store.leads || []),
                    type: leadType,
                    productId: body.productId || null,
                    productTitle: body.productTitle || null,
                    data: body.data || {},
                    date: body.date || '',
                    status: 'new',
                    createdAt: new Date().toISOString()
                };
                store.leads = store.leads || [];
                store.leads.push(newLead);
                persist();
                return Promise.resolve(jsonResponse(201, { ok: true, id: newLead.id }));
            }

            return Promise.resolve(errorResponse(404, 'Демо-метод не найден'));
        } catch (error) {
            return Promise.resolve(errorResponse(507, error.message || 'Ошибка демо-хранилища'));
        }
    }

    window.fetch = function (input, init) {
        var path = pathOnly(input);
        if (path.indexOf('/api/') === 0) {
            return ensureStore().then(function () {
                return handleApi(path, init || {});
            }).catch(function (error) {
                return errorResponse(500, error.message || 'Ошибка демо-режима');
            });
        }
        return originalFetch(input, init);
    };

    function bindResetButton() {
        var button = document.getElementById('demoResetBtn');
        if (!button) return;
        button.addEventListener('click', function () {
            if (window.confirm('Сбросить демо-данные и вернуть исходные товары, статьи и отзывы?')) {
                try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
                location.reload();
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bindResetButton);
    } else {
        bindResetButton();
    }

    // Прогреваем демо-хранилище заранее, чтобы первый экран открывался быстрее.
    ensureStore().catch(function () {});
})();
