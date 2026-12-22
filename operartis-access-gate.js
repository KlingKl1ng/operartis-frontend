(function () {
    var config = window.OPERARTIS_ACCESS_GATE || {};
    if (config.enabled === false) return;

    var appSelector = config.appSelector || '#root';
    var gateId = config.gateId || 'operartis-module-access-gate';
    var backHref = config.backHref || './index.html';
    var root = null;
    var gate = null;
    var styleId = 'operartis-module-access-gate-style';
    var initialized = false;
    var verifying = false;

    var COPY = {
        en: {
            title: 'Sign in',
            signIn: 'Sign in',
            back: 'Back to the website',
            helpPrompt: "Don't have an account yet?",
            helpLink: 'Contact Operartis',
            asideText: 'One platform that turns your data into plans you can use, from demand and stock to routes, staff and operating theatres.',
            dashboard: {
                subtitle: 'Dashboard',
                body: 'Use the account from your invitation.',
                aria: 'Sign in required to continue',
            },
            module: {
                subtitle: 'Module access',
                body: 'Use the account from your invitation.',
                aria: 'Module access requires sign in',
            },
        },
        vi: {
            title: 'Đăng nhập',
            signIn: 'Đăng nhập',
            back: 'Về trang web',
            helpPrompt: 'Bạn chưa có tài khoản?',
            helpLink: 'Liên hệ Operartis',
            asideText: 'Một nền tảng biến dữ liệu của bạn thành kế hoạch thực thi được, từ nhu cầu và tồn kho đến tuyến giao hàng, nhân sự và phòng mổ.',
            dashboard: {
                subtitle: 'Bảng điều khiển',
                body: 'Dùng tài khoản trong lời mời của bạn.',
                aria: 'Cần đăng nhập để tiếp tục',
            },
            module: {
                subtitle: 'Truy cập mô-đun',
                body: 'Dùng tài khoản trong lời mời của bạn.',
                aria: 'Cần đăng nhập để truy cập mô-đun',
            },
        },
        de: {
            title: 'Anmelden',
            signIn: 'Anmelden',
            back: 'Zur Website',
            helpPrompt: 'Sie haben noch kein Konto?',
            helpLink: 'Operartis kontaktieren',
            asideText: 'Eine Plattform, die Ihre Daten in umsetzbare Pläne verwandelt, von Bedarf und Bestand bis zu Touren, Personal und OP-Sälen.',
            dashboard: {
                subtitle: 'Dashboard',
                body: 'Mit dem Konto aus Ihrer Einladung.',
                aria: 'Anmeldung erforderlich',
            },
            module: {
                subtitle: 'Modulzugriff',
                body: 'Mit dem Konto aus Ihrer Einladung.',
                aria: 'Modulzugriff erfordert Anmeldung',
            },
        },
    };

    // The large name beside the form; \u00ad marks where a long word may break.
    var MODULE_SUBTITLES = {
        forecaster: {
            en: 'Machine-Learning Forecaster',
            vi: 'Dự báo học máy',
            de: 'Machine-Learning Prognose',
        },
        mlforecaster: {
            en: 'Advanced-ML Forecaster',
            vi: 'Dự báo học máy nâng cao',
            de: 'Erweiterte ML-Prognose',
        },
        abcxyz: {
            en: 'ABC-XYZ Analysis',
            vi: 'Phân tích ABC-XYZ',
            de: 'ABC-XYZ Analyse',
        },
        inventory: {
            en: 'Inventory Optimizer',
            vi: 'Tối ưu hóa tồn kho',
            de: 'Bestands\u00adoptimierung',
        },
        vrp: {
            en: 'Vehicle Routing',
            vi: 'Định tuyến phương tiện',
            de: 'Fahrzeug\u00adrouten\u00adplanung',
        },
        container: {
            en: 'Container Optimization',
            vi: 'Tối ưu hóa container',
            de: 'Container-Optimierung',
        },
        workforce: {
            en: 'Workforce Scheduling',
            vi: 'Điều phối nhân sự',
            de: 'Personal\u00adeinsatz\u00adplanung',
        },
        surgery: {
            en: 'Surgery Scheduling',
            vi: 'Lập lịch phẫu thuật',
            de: 'OP-Planung',
        },
    };

    function resolveModuleKey() {
        if (config.moduleKey) return config.moduleKey;
        var path = String(window.location.pathname || '').toLowerCase();
        var file = path.split('/').pop() || '';
        return file.replace(/\.html$/, '');
    }

    function moduleSubtitle() {
        var bundle = MODULE_SUBTITLES[resolveModuleKey()];
        if (!bundle) return '';
        var lang = currentLang();
        return bundle[lang] || bundle.en || '';
    }

    function resolveGateScope() {
        if (config.gateType === 'dashboard' || config.gateType === 'module') {
            return config.gateType;
        }
        var path = String(window.location.pathname || '').toLowerCase();
        var file = path.split('/').pop() || '';
        if (file === 'dashboard' || file === 'dashboard.html' || file.indexOf('dashboard.html') === 0) {
            return 'dashboard';
        }
        return 'module';
    }

    function currentLang() {
        try {
            if (typeof window.getOperartisLang === 'function') {
                return window.getOperartisLang();
            }
        } catch (error) { }
        var lang = document.documentElement.lang || 'en';
        return String(lang).toLowerCase().split('-')[0];
    }

    function t(key) {
        var lang = currentLang();
        var bundle = COPY[lang] || COPY.en;
        var scope = resolveGateScope();
        if (key === 'subtitle' || key === 'body' || key === 'aria') {
            var scoped = bundle[scope] && bundle[scope][key];
            if (scoped) return scoped;
            return (COPY.en[scope] && COPY.en[scope][key]) || '';
        }
        return bundle[key] || COPY.en[key] || '';
    }

    function authReady() {
        return window.OperartisAuth && typeof window.OperartisAuth.refresh === 'function';
    }

    function addStyles() {
        if (document.getElementById(styleId)) return;
        var link = document.createElement('link');
        link.id = styleId;
        link.rel = 'stylesheet';
        link.href = './operartis-access-shell.css?v=20261222-new-look';
        document.head.appendChild(link);
    }

    function buildGate() {
        gate = document.getElementById(gateId);
        if (gate) return gate;

        gate = document.createElement('div');
        gate.id = gateId;
        gate.className = 'operartis-access-shell';
        gate.setAttribute('data-tool', resolveModuleKey()); // picks the drawing
        gate.setAttribute('role', 'region');
        gate.hidden = true;
        gate.innerHTML = [
            '<div class="access-aside">',
            '  <a class="access-logo" data-op-access-home><img src="./icononly_transparent_nobuffer.png" alt="">OPERARTIS</a>',
            '  <div class="access-art"></div>',
            '  <p class="access-name" data-op-access="subtitle"></p>',
            '  <p class="access-text" data-op-access="asideText"></p>',
            '</div>',
            '<div class="access-card">',
            '  <a class="access-back" data-op-access-home data-op-access="back"></a>',
            '  <div class="access-main">',
            '    <h1 data-op-access="title"></h1>',
            '    <p class="sub" data-op-access="body"></p>',
            '    <div class="access-form-host" data-op-auth-host></div>',
            '    <button type="button" class="access-sign-in" data-op-access-login data-op-access="signIn"></button>',
            '  </div>',
            '  <p class="access-help"><span data-op-access="helpPrompt"></span> <a href="mailto:info@operartis.io" data-op-access="helpLink"></a></p>',
            '</div>',
        ].join('');
        document.body.appendChild(gate);

        gate.querySelector('[data-op-access-login]').addEventListener('click', function () {
            if (window.OperartisAuth && typeof window.OperartisAuth.showLogin === 'function') {
                window.OperartisAuth.showLogin();
                return;
            }
            var attempts = 0;
            var timer = window.setInterval(function () {
                attempts += 1;
                if (window.OperartisAuth && typeof window.OperartisAuth.showLogin === 'function') {
                    window.clearInterval(timer);
                    window.OperartisAuth.showLogin();
                } else if (attempts > 20) {
                    window.clearInterval(timer);
                }
            }, 100);
        });
        syncText();
        return gate;
    }

    function syncText() {
        if (!gate) return;
        gate.setAttribute('aria-label', t('aria'));
        var texts = {
            subtitle: config.subtitle || (resolveGateScope() === 'module' && moduleSubtitle()) || t('subtitle'),
            body: config.body || t('body'),
        };
        gate.querySelectorAll('[data-op-access]').forEach(function (element) {
            var key = element.getAttribute('data-op-access');
            element.textContent = texts[key] || t(key);
        });
        gate.querySelectorAll('[data-op-access-home]').forEach(function (link) { link.href = backHref; });
    }

    // Show the sign-in form inside the card. Without the shared sign-in script the card keeps its button.
    function mountInlineForm() {
        if (!gate) return;
        var host = gate.querySelector('[data-op-auth-host]');
        var auth = window.OperartisAuth;
        if (!host || !auth || typeof auth.mountInline !== 'function') return;
        if (auth.mountInline(host)) gate.classList.add('has-inline-form');
    }

    function setAppVisible(visible) {
        root = root || document.querySelector(appSelector);
        if (root) root.classList.toggle('operartis-module-hidden', !visible);
        document.body.classList.toggle('operartis-module-access-active', !visible);
    }

    function showGate() {
        addStyles();
        buildGate();
        setAppVisible(false);
        gate.classList.remove('is-checking');
        gate.hidden = false;
        gate.removeAttribute('aria-hidden');
        mountInlineForm();
    }

    function hideGate() {
        addStyles();
        buildGate();
        setAppVisible(true);
        gate.hidden = true;
        gate.setAttribute('aria-hidden', 'true');
    }

    function handleUser(user) {
        if (user && user.email) hideGate();
        else showGate();
    }

    function verifyAuth(attempt) {
        if (verifying) return;
        if (!authReady()) {
            if ((attempt || 0) < 40) {
                window.setTimeout(function () { verifyAuth((attempt || 0) + 1); }, 100);
                return;
            }
            showGate();
            return;
        }

        verifying = true;
        window.OperartisAuth.refresh()
            .then(handleUser)
            .catch(function () {
                showGate();
            })
            .finally(function () {
                verifying = false;
            });
    }

    function init() {
        if (initialized) return;
        initialized = true;

        addStyles();
        buildGate();
        setAppVisible(false);
        // Until the session check answers, show the shell without the card, so nobody sees a form they do not need
        gate.classList.add('is-checking');
        gate.hidden = false;
        gate.removeAttribute('aria-hidden');
        verifyAuth(0);

        window.addEventListener('operartis:authenticated', function (event) {
            handleUser(event.detail && event.detail.user);
        });
        window.addEventListener('operartis:auth-state', function (event) {
            handleUser(event.detail && event.detail.user);
        });
        window.addEventListener('operartis:logged-out', function () {
            showGate();
        });
        window.addEventListener('operartis:lang-change', syncText);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
