/*
 * Scroll memory for the public pages.
 *
 * Our pages scroll inside <main>, not the window, so the browser's own scroll restoration
 * (which only covers the window) sends Back / swipe-back to the top of the page. This keeps
 * the position of <main> for each history entry and puts it back when the visitor returns
 * with Back or Forward. When the browser serves the page from its back-forward cache the page
 * is already where it was, and this script stays out of the way.
 */
(function () {
    'use strict';
    if (window.__operartisScrollMemory) return;
    window.__operartisScrollMemory = true;

    var PREFIX = 'operartis_scroll:';
    var MAX_WAIT_MS = 4000;
    var SETTLE_MS = 700;

    function storageGet(key) {
        try { return window.sessionStorage.getItem(key); } catch (e) { return null; }
    }
    function storageSet(key, value) {
        try { window.sessionStorage.setItem(key, value); } catch (e) { /* private mode or full */ }
    }

    // One id per history entry, kept in history.state so Back finds the same entry again even
    // when the same page appears twice in the history.
    function entryKey() {
        var state = history.state;
        var id = state && typeof state === 'object' ? state.opScrollId : null;
        if (!id) {
            id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
            try {
                var next = state && typeof state === 'object' ? Object.assign({}, state) : {};
                next.opScrollId = id;
                history.replaceState(next, '');
            } catch (e) {
                return PREFIX + location.pathname + location.search;
            }
        }
        return PREFIX + id;
    }

    function isScrollable(node) {
        if (!node) return false;
        var overflowY = window.getComputedStyle(node).overflowY;
        return overflowY === 'auto' || overflowY === 'scroll';
    }

    function findScroller() {
        var mains = document.querySelectorAll('main');
        for (var i = 0; i < mains.length; i += 1) {
            if (isScrollable(mains[i])) return mains[i];
        }
        return null;
    }

    function navigationType() {
        try {
            var entry = performance.getEntriesByType('navigation')[0];
            if (entry && entry.type) return entry.type;
        } catch (e) { /* older browsers */ }
        if (performance.navigation && performance.navigation.type === 2) return 'back_forward';
        return 'navigate';
    }

    var key = entryKey();
    var scroller = null;
    var restoring = false;
    var saveTimer = 0;

    function save() {
        if (!scroller || restoring) return;
        storageSet(key, String(Math.round(scroller.scrollTop)));
    }

    function onScroll() {
        if (restoring) return;
        clearTimeout(saveTimer);
        saveTimer = setTimeout(save, 120);
    }

    function attach(node) {
        if (scroller === node) return;
        if (scroller) scroller.removeEventListener('scroll', onScroll);
        scroller = node;
        scroller.addEventListener('scroll', onScroll, { passive: true });
    }

    function restore(target) {
        restoring = true;
        var started = Date.now();
        var reachedAt = 0;
        var cancelled = false;

        function cancel() {
            cancelled = true;
        }
        // The visitor takes over: stop moving the page.
        ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (type) {
            window.addEventListener(type, cancel, { once: true, passive: true, capture: true });
        });

        function finish() {
            restoring = false;
            save();
        }

        function step() {
            if (cancelled) return finish();
            var node = findScroller();
            if (node) {
                attach(node);
                var room = node.scrollHeight - node.clientHeight;
                if (room >= target - 2) {
                    if (Math.abs(node.scrollTop - target) > 2) node.scrollTop = target;
                    if (!reachedAt) reachedAt = Date.now();
                    // Keep it there while late content (fonts, images, animations) settles.
                    if (Date.now() - reachedAt >= SETTLE_MS) return finish();
                } else if (Date.now() - started > MAX_WAIT_MS) {
                    node.scrollTop = target;
                    return finish();
                }
            } else if (Date.now() - started > MAX_WAIT_MS) {
                return finish();
            }
            requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
    }

    function start() {
        var saved = parseInt(storageGet(key) || '', 10);
        if (navigationType() === 'back_forward' && saved > 0) {
            restore(saved);
            return;
        }
        // Wait for the page to render its <main>, then start remembering.
        var tries = 0;
        (function wait() {
            var node = findScroller();
            if (node) return attach(node);
            if ((tries += 1) < 240) requestAnimationFrame(wait);
        })();
    }

    window.addEventListener('pagehide', save);
    // Restored from the back-forward cache: the page kept its position; refresh the stored value.
    window.addEventListener('pageshow', function (event) {
        if (event.persisted) save();
    });

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
})();
