// WorldBook Search 1.1.1 — character bindings and editor/transfer lorebook pickers.
(function () {
    'use strict';

    const PICKER = 'select#world_editor_select, select#move_entry_target_select';
    const SELECTOR = '.character_world_info_selector, .character_extra_world_info_selector, ' + PICKER;
    const instances = new WeakMap();
    const normalize = value => String(value ?? '').normalize('NFKC').toLocaleLowerCase().trim();

    function attach(select) {
        // The original hidden template is cloned each time the binding popup opens.
        // Never modify that template, nor attach twice to a live select.
        if (select.closest('#character_world_template, .template_element') || instances.has(select)) return;
        if (select.matches(PICKER) && typeof document.createElement('dialog').showModal === 'function') {
            attachPicker(select);
            return;
        }
        const multiple = select.multiple;
        const panel = document.createElement('div');
        panel.className = 'wbs-name-search';
        const row = document.createElement('div');
        row.className = 'wbs-search-row';
        const input = document.createElement('input');
        input.type = 'search';
        input.className = 'text_pole wbs-search-input';
        input.placeholder = select.matches(PICKER) ? '搜索世界书名称…' : multiple ? '搜索附加世界书名称…' : '搜索主世界书名称…';
        input.setAttribute('aria-label', input.placeholder);
        input.autocomplete = 'off';
        input.spellcheck = false;
        const clear = document.createElement('button');
        clear.type = 'button';
        clear.className = 'menu_button wbs-clear';
        clear.textContent = '清空';
        clear.setAttribute('aria-label', '清空搜索词');
        row.append(input, clear);
        const status = document.createElement('div');
        status.className = 'wbs-status';
        status.setAttribute('aria-live', 'polite');
        const results = document.createElement('div');
        results.className = 'wbs-results';
        results.setAttribute('aria-label', '世界书搜索结果');
        panel.append(row, status, results);
        select.before(panel);

        let limit = 60;
        function choose(option) {
            if (!option.isConnected || !select.contains(option) || option.disabled || select.disabled) return;
            if (multiple) {
                option.selected = !option.selected;
            } else {
                if (option.selected) return;
                select.selectedIndex = option.index;
            }
            // Keep original option index values untouched. Both ST's jQuery change
            // handler and Select2 listen to this event and save their normal state.
            select.dispatchEvent(new Event('change', { bubbles: true }));
            render();
        }

        function render() {
            const terms = normalize(input.value).split(/\s+/).filter(Boolean);
            const options = Array.from(select.options).filter(option => option.value !== '' && !option.disabled);
            const selectedCount = options.filter(option => option.selected).length;
            clear.disabled = terms.length === 0;
            results.replaceChildren();
            results.hidden = terms.length === 0;
            if (!terms.length) {
                status.textContent = multiple
                    ? '已绑定 ' + selectedCount + ' 本 · 输入名称查找'
                    : options.length + ' 本世界书 · 输入名称查找';
                return;
            }
            const matches = options.filter(option => {
                const name = normalize(option.textContent || option.label);
                return terms.every(term => name.includes(term));
            });
            status.textContent = '找到 ' + matches.length + ' 本' + (multiple ? ' · 已绑定 ' + selectedCount + ' 本' : '');
            if (!matches.length) {
                const empty = document.createElement('div');
                empty.className = 'wbs-empty';
                empty.textContent = '没有匹配的世界书';
                results.append(empty);
                return;
            }
            const fragment = document.createDocumentFragment();
            for (const option of matches.slice(0, limit)) {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'wbs-result' + (option.selected ? ' wbs-selected' : '');
                button.setAttribute('aria-pressed', String(option.selected));
                button.disabled = select.disabled;
                const name = document.createElement('span');
                name.className = 'wbs-book-name';
                name.textContent = option.textContent || option.label;
                const action = document.createElement('span');
                action.className = 'wbs-result-action';
                action.textContent = option.selected ? (multiple ? '✓ 已绑定' : '✓ 当前') : (multiple ? '+ 绑定' : '选择');
                button.append(name, action);
                button.addEventListener('click', () => choose(option));
                fragment.append(button);
            }
            if (matches.length > limit) {
                const more = document.createElement('button');
                more.type = 'button';
                more.className = 'menu_button wbs-more';
                more.textContent = '显示更多（剩余 ' + (matches.length - limit) + ' 本）';
                more.addEventListener('click', () => { limit += 60; render(); });
                fragment.append(more);
            }
            results.append(fragment);
        }

        const resetLimit = () => { limit = 60; render(); };
        input.addEventListener('input', resetLimit);
        input.addEventListener('keydown', event => {
            if (event.key === 'Enter') {
                event.preventDefault();
                event.stopPropagation();
            }
            // Keep search typing local rather than triggering Tavern shortcuts.
        });
        clear.addEventListener('click', () => { input.value = ''; resetLimit(); input.focus(); });
        select.addEventListener('change', render);
        // Select2 often triggers synthetic jQuery change events rather than a
        // native event, so listen to those too when jQuery is available.
        if (typeof window.jQuery === 'function') {
            window.jQuery(select).on('change.wbsNameSearch', render);
        }
        const optionObserver = new MutationObserver(render);
        optionObserver.observe(select, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['disabled', 'selected', 'label', 'value'] });
        instances.set(select, { panel, optionObserver, render });
        render();
    }

    // A native Android select has no editable search field. Use a local dialog
    // for these two exact selectors, retaining the host's real select and values.
    function attachPicker(select) {
        const isMove = select.id === 'move_entry_target_select';
        const title = isMove ? '选择目标世界书' : '选择要编辑的世界书';
        const trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.className = 'text_pole wbs-picker-trigger' + (isMove ? ' wbs-picker-transfer' : '');
        trigger.setAttribute('aria-label', title);
        trigger.setAttribute('aria-haspopup', 'dialog');
        trigger.setAttribute('aria-expanded', 'false');
        const label = document.createElement('span');
        const arrow = document.createElement('span');
        arrow.className = 'wbs-picker-arrow';
        arrow.textContent = '▾';
        arrow.setAttribute('aria-hidden', 'true');
        trigger.append(label, arrow);
        select.before(trigger);
        select.classList.add('wbs-proxied-select');

        let dialog, input, results, status, limit = 60;
        function render() {
            label.textContent = select.selectedOptions[0]?.label || title;
            trigger.title = label.textContent;
            trigger.disabled = select.disabled;
            if (!dialog?.open) return;
            const terms = normalize(input.value).split(/\s+/).filter(Boolean);
            const options = Array.from(select.options).filter(o => !o.hidden && !o.disabled && !o.closest('optgroup[disabled]'));
            const books = options.filter(o => o.value !== '');
            const matches = books.filter(o => terms.every(term => normalize(o.label).includes(term)));
            status.textContent = '找到 ' + matches.length + ' / ' + books.length + ' 本';
            results.replaceChildren();
            const fragment = document.createDocumentFragment();
            function row(option) {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'wbs-result' + (option.selected ? ' wbs-selected' : '');
                b.setAttribute('aria-pressed', String(option.selected));
                const name = document.createElement('span');
                name.className = 'wbs-book-name';
                name.textContent = option.label;
                const action = document.createElement('span');
                action.className = 'wbs-result-action';
                action.textContent = option.selected ? '✓ 当前' : '选择';
                b.append(name, action);
                b.addEventListener('click', event => {
                    // Do not let a result click reach the host's outside-click handler.
                    event.stopPropagation();
                    if (!select.isConnected || select.disabled || !select.contains(option) || option.disabled || option.closest('optgroup[disabled]')) return;
                    const changed = select.selectedIndex !== option.index;
                    select.selectedIndex = option.index;
                    dialog.close();
                    if (changed) select.dispatchEvent(new Event('change', { bubbles: true }));
                    render();
                });
                fragment.append(b);
            }
            // Preserve the host's ability to clear the editor or transfer selection.
            if (!terms.length) options.filter(o => o.value === '').forEach(row);
            matches.slice(0, limit).forEach(row);
            if (!matches.length && terms.length) {
                const empty = document.createElement('div');
                empty.className = 'wbs-empty';
                empty.textContent = '没有匹配的世界书';
                fragment.append(empty);
            }
            if (matches.length > limit) {
                const more = document.createElement('button');
                more.type = 'button';
                more.className = 'menu_button wbs-more';
                more.textContent = '显示更多（剩余 ' + (matches.length - limit) + ' 本）';
                more.addEventListener('click', () => {
                    const top = results.scrollTop;
                    limit += 60; render(); results.scrollTop = top;
                });
                fragment.append(more);
            }
            results.append(fragment);
        }

        function open() {
            if (!select.isConnected || select.disabled || dialog?.open) return;
            dialog = document.createElement('dialog');
            dialog.className = 'wbs-picker-dialog';
            dialog.setAttribute('aria-label', title);
            const header = document.createElement('div');
            header.className = 'wbs-picker-header';
            const heading = document.createElement('strong');
            heading.textContent = title;
            const close = document.createElement('button');
            close.type = 'button'; close.className = 'menu_button';
            close.textContent = '取消';
            // Focus a button on open so Android doesn't immediately show its IME.
            close.autofocus = true;
            close.addEventListener('click', event => { event.stopPropagation(); dialog.close(); });
            header.append(heading, close);
            const search = document.createElement('div');
            search.className = 'wbs-search-row';
            input = document.createElement('input');
            input.type = 'search'; input.className = 'text_pole wbs-search-input';
            input.placeholder = '输入世界书名称…';
            input.setAttribute('aria-label', '搜索世界书名称');
            input.autocomplete = 'off'; input.spellcheck = false;
            const clear = document.createElement('button');
            clear.type = 'button'; clear.className = 'menu_button wbs-clear';
            clear.textContent = '清空';
            search.append(input, clear);
            status = document.createElement('div');
            status.className = 'wbs-status'; status.setAttribute('aria-live', 'polite');
            results = document.createElement('div');
            results.className = 'wbs-results wbs-picker-results';
            dialog.append(header, search, status, results);
            const current = dialog;
            current.addEventListener('close', () => {
                current.remove();
                if (dialog === current) dialog = null;
                trigger.setAttribute('aria-expanded', 'false');
                if (trigger.isConnected) trigger.focus({preventScroll:true});
            });
            // ST/TT close an unpinned drawer on html-level touchstart/mousedown
            // outside the drawer. Native dialog top-layer placement must not
            // separate its DOM ancestry from the owning editor or transfer popup.
            // Stop bubbling only; scrolling, tapping and focus retain defaults.
            for (const type of ['pointerdown','pointerup','touchstart','touchend','mousedown','mouseup','click']) {
                current.addEventListener(type, event => event.stopPropagation());
            }
            current.addEventListener('keydown', event => {
                // Do not submit/cancel the host's move/copy popup when typing.
                if (event.key === 'Enter' && event.target === input) event.preventDefault();
                if (event.key === 'Escape') { event.preventDefault(); current.close(); }
                event.stopPropagation();
            });
            clear.addEventListener('click', () => { input.value = ''; limit = 60; render(); input.focus(); });
            input.addEventListener('input', () => { limit = 60; render(); results.scrollTop = 0; });
            select.parentElement.append(current);
            try { current.showModal(); }
            catch {
                current.remove(); dialog = null; trigger.remove();
                select.classList.remove('wbs-proxied-select');
                return;
            }
            trigger.setAttribute('aria-expanded', 'true');
            limit = 60;
            render();
            close.focus({preventScroll:true});
        }
        for (const type of ['pointerdown','pointerup','touchstart','touchend','mousedown','mouseup']) {
            trigger.addEventListener(type, event => event.stopPropagation());
        }
        trigger.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); open(); });
        select.addEventListener('change', render);
        if (typeof window.jQuery === 'function') window.jQuery(select).on('change.wbsNameSearch', render);
        const optionObserver = new MutationObserver(render);
        optionObserver.observe(select, { childList:true, subtree:true, characterData:true, attributes:true, attributeFilter:['disabled','selected','label','value','hidden'] });
        instances.set(select, { panel:trigger, optionObserver, render, dispose:() => {if(dialog?.open) dialog.close(); dialog?.remove(); select.classList.remove('wbs-proxied-select');} });
        render();
    }

    function scan(node) {
        if (node.nodeType !== 1 && node.nodeType !== 9) return;
        if (node.matches?.(SELECTOR)) attach(node);
        node.querySelectorAll?.(SELECTOR).forEach(attach);
    }

    function init() {
        scan(document);
        // Only inspect newly inserted subtrees, not every node on every keystroke.
        new MutationObserver(records => {
            for (const record of records) {
                for (const node of record.addedNodes) scan(node);
                for (const node of record.removedNodes) {
                    if (node.nodeType !== 1) continue;
                    const removed = node.matches(SELECTOR) ? [node] : Array.from(node.querySelectorAll(SELECTOR));
                    for (const select of removed) {
                        if (select.isConnected) continue;
                        const item = instances.get(select);
                        if (item) {
                            item.dispose?.();
                            item.optionObserver.disconnect();
                            select.removeEventListener('change', item.render);
                            item.panel.remove();
                            if (typeof window.jQuery === 'function') window.jQuery(select).off('.wbsNameSearch');
                            instances.delete(select);
                        }
                    }
                }
            }
        }).observe(document.body, { childList: true, subtree: true });
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
    else init();
})();
