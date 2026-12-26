humhub.module('modernTheme.marketplacePagination', function(module, require, $) {

    var PAGE_SIZE = 24;
    var HIDDEN_CLASS = 'mt2026-marketplace-hidden';

    var isVisible = function(el) {
        var cs = window.getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') return false;
        var rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
    };

    var paginate = function() {
        var cards = Array.prototype.slice.call(document.querySelectorAll('.card-module'));
        if (!cards.length) return;

        // Reset a previous run (pjax re-init) before measuring.
        var old = document.querySelectorAll('.mt2026-marketplace-more');
        for (var o = 0; o < old.length; o++) old[o].parentNode.removeChild(old[o]);
        for (var c = 0; c < cards.length; c++) cards[c].classList.remove(HIDDEN_CLASS);

        var visibleCards = cards.filter(isVisible);
        if (visibleCards.length <= PAGE_SIZE) return;

        var total = visibleCards.length;
        var shown = PAGE_SIZE;
        for (var i = shown; i < total; i++) visibleCards[i].classList.add(HIDDEN_CLASS);

        var grid = visibleCards[0].closest('.row.cards') || visibleCards[0].parentElement;
        if (!grid || !grid.parentNode) return;

        var wrapper = document.createElement('div');
        wrapper.className = 'mt2026-marketplace-more';

        var count = document.createElement('p');
        count.className = 'mt2026-marketplace-count';
        count.setAttribute('aria-live', 'polite');

        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn btn-light mt2026-marketplace-load-more';
        button.textContent = 'Show more modules';

        var update = function() {
            count.textContent = 'Showing ' + shown + ' of ' + total + ' modules';
            if (shown >= total && button.parentNode) button.parentNode.removeChild(button);
        };

        button.addEventListener('click', function() {
            var next = Math.min(shown + PAGE_SIZE, total);
            for (var k = shown; k < next; k++) visibleCards[k].classList.remove(HIDDEN_CLASS);
            shown = next;
            update();
        });

        wrapper.appendChild(count);
        wrapper.appendChild(button);
        grid.parentNode.insertBefore(wrapper, grid.nextSibling);
        update();
    };

    var init = function() {
        paginate();
    };

    var unload = function() {
        var hidden = document.querySelectorAll('.card-module.' + HIDDEN_CLASS);
        for (var i = 0; i < hidden.length; i++) hidden[i].classList.remove(HIDDEN_CLASS);
        var more = document.querySelectorAll('.mt2026-marketplace-more');
        for (var j = 0; j < more.length; j++) more[j].parentNode.removeChild(more[j]);
    };

    module.initOnPjaxLoad = true;
    module.export({ init: init, unload: unload });
});
